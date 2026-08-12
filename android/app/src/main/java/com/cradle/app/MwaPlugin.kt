package com.creadletechafrica.app

import android.net.Uri
import android.util.Base64
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.solana.mobilewalletadapter.clientlib.ActivityResultSender
import com.solana.mobilewalletadapter.clientlib.ConnectionIdentity
import com.solana.mobilewalletadapter.clientlib.MobileWalletAdapter
import com.solana.mobilewalletadapter.clientlib.Solana
import com.solana.mobilewalletadapter.clientlib.TransactionResult
// successPayload is a top-level Kotlin extension property (see the
// library's DataModels.kt), not a member of TransactionResult — it has to
// be imported explicitly or it won't resolve.
import com.solana.mobilewalletadapter.clientlib.successPayload
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

private const val BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"

// Solana public keys need to cross to JS as base58 (the standard Solana
// address format). Implemented locally rather than pulled in as a
// dependency (e.g. com.funkatronics.encoders.Base58) — that package is a
// transitive dependency of the MWA client library that isn't reliably
// exposed on the compile classpath, and this is a small, well-understood
// algorithm on its own.
private fun base58Encode(input: ByteArray): String {
    if (input.isEmpty()) return ""

    var zeros = 0
    while (zeros < input.size && input[zeros].toInt() == 0) zeros++

    val digits = input.copyOf()
    val encoded = CharArray(input.size * 2)
    var outputStart = encoded.size

    var inputStart = zeros
    while (inputStart < digits.size) {
        var remainder = 0
        for (i in inputStart until digits.size) {
            val value = (digits[i].toInt() and 0xFF) + remainder * 256
            digits[i] = (value / 58).toByte()
            remainder = value % 58
        }
        encoded[--outputStart] = BASE58_ALPHABET[remainder]
        if (digits[inputStart].toInt() == 0) inputStart++
    }

    repeat(zeros) { encoded[--outputStart] = BASE58_ALPHABET[0] }

    return String(encoded, outputStart, encoded.size - outputStart)
}

/**
 * Exposes Solana Mobile's Mobile Wallet Adapter (MWA) protocol to the JS
 * layer as three methods: connect, disconnect, signTransaction.
 *
 * This exists because MWA requires launching an Android Activity to
 * associate with an installed wallet app (Phantom, Solflare, etc.) — that's
 * not something plain JS running inside a WebView can do by itself. This
 * plugin does the Activity part; src/lib/mwaBridge.js is the JS-side client
 * for it, shaped to match the existing Phantom/Solflare provider interface
 * used throughout the app (see src/walletProviders.js).
 *
 * One MobileWalletAdapter instance is kept per plugin lifetime so a
 * successful mainnet authToken can be reused for signing within a
 * single app session. The JS side may persist a token for reconnects, but
 * connect() deliberately ignores it and establishes a fresh mainnet
 * authorization so an old testnet/devnet token can never select the wrong
 * cluster.
 */
@CapacitorPlugin(name = "Mwa")
class MwaPlugin : Plugin() {

    private var walletAdapter: MobileWalletAdapter? = null

    // Must be created here, in load() — which Capacitor calls while the
    // Activity is still being set up, before it reaches STARTED — rather
    // than lazily inside connect()/disconnect()/signTransaction(). Those
    // methods only run in response to a button tap, by which point the
    // Activity is already RESUMED, and AndroidX's registerForActivityResult
    // (which ActivityResultSender wraps) throws IllegalStateException if
    // you register after STARTED. Creating one sender here and reusing it
    // avoids that crash.
    private lateinit var activityResultSender: ActivityResultSender

    override fun load() {
        super.load()
        activityResultSender = ActivityResultSender(activity)
    }

    private fun adapter(): MobileWalletAdapter {
        val existing = walletAdapter
        val adapter = existing ?: MobileWalletAdapter(
            connectionIdentity = ConnectionIdentity(
                // Must be a domain we actually control and that hosts
                // /.well-known/assetlinks.json declaring this app's package
                // + signing cert fingerprint (see that file for details).
                // Wallets that verify app identity (Phantom in particular)
                // reject authorization outright if this URI can't be
                // associated with the requesting app, which is what was
                // happening when this pointed at cradletechafrica.app --
                // a domain nothing in this project actually serves.
                identityUri = Uri.parse("https://cradlebeta.habixgroup.top"),
                iconUri = Uri.parse("favicon.ico"),
                identityName = "Cradle",
            ),
        ).also {
            // MobileWalletAdapter defaults to Devnet. transact() performs its
            // own authorization *before* its lambda runs, so supplying a
            // mainnet chain inside that lambda is too late: the wallet has
            // already received a Devnet request. Set the library's actual
            // network selector before every transaction is started.
            it.blockchain = Solana.Mainnet
            walletAdapter = it
        }
        return adapter
    }

    @PluginMethod
    fun connect(call: PluginCall) {
        // Do not restore JavaScript-persisted tokens. They are network-bound
        // and an old Devnet/Testnet token can never become a Mainnet token.
        val adapter = adapter()
        adapter.authToken = null

        CoroutineScope(Dispatchers.Main).launch {
            // transact() authorizes using adapter.blockchain. It is explicitly
            // Solana.Mainnet in adapter(), before this authorization begins.
            //
            // transact() is only guaranteed to return TransactionResult.NoWalletFound
            // for the "clean" no-wallet-installed case. In practice (especially on
            // emulators with no wallet app registered for the solana-wallet:// scheme)
            // it can instead throw before producing any TransactionResult. Left
            // unguarded, an exception here escapes this Dispatchers.Main coroutine
            // uncaught and crashes the app rather than surfacing as a JS rejection.
            val result = try {
                adapter.transact(activityResultSender) {}
            } catch (e: Exception) {
                call.reject(
                    e.message ?: "No Solana wallet app (Phantom, Solflare, etc.) was found on this device.",
                    "MWA_EXCEPTION",
                )
                return@launch
            }
            when (result) {
                is TransactionResult.Success -> {
                    val account = result.authResult.accounts.firstOrNull()
                    if (account == null) {
                        call.reject("Wallet returned no account")
                        return@launch
                    }
                    val ret = JSObject()
                    ret.put("publicKey", base58Encode(account.publicKey))
                    ret.put("authToken", result.authResult.authToken)
                    call.resolve(ret)
                }
                is TransactionResult.NoWalletFound -> call.reject(
                    "No Solana wallet app (Phantom, Solflare, etc.) was found on this device.",
                    "NO_WALLET_FOUND",
                )
                is TransactionResult.Failure -> call.reject(
                    result.e.message ?: "Wallet connection failed",
                )
            }
        }
    }

    @PluginMethod
    fun disconnect(call: PluginCall) {
        val adapter = walletAdapter
        if (adapter == null) {
            call.resolve()
            return
        }
        // MWA sessions are ended client-side by discarding the auth token;
        // the next connect() will authorize again if needed.
        // Keep the Capacitor disconnect method so the JS bridge can clear its
        // local wallet state without trying to call a non-existent MWA API.
        walletAdapter = null
        call.resolve()
    }

    @PluginMethod
    fun signTransaction(call: PluginCall) {
        val base64Tx = call.getString("transaction")
        if (base64Tx.isNullOrEmpty()) {
            call.reject("Missing 'transaction' parameter")
            return
        }

        val adapter = adapter()
        val txBytes = Base64.decode(base64Tx, Base64.NO_WRAP)

        CoroutineScope(Dispatchers.Main).launch {
            // transact() authorizes/reauthorizes on Mainnet before this
            // lambda. Do not call authorize() here: that previous pattern
            // let transact's default-Devnet authorization run first.
            //
            // Same reasoning as connect(): guard against transact() throwing
            // instead of returning TransactionResult.NoWalletFound, so a
            // missing/misbehaving wallet app rejects the JS call rather than
            // crashing the app.
            val result = try {
                adapter.transact(activityResultSender) {
                    signTransactions(arrayOf(txBytes))
                }
            } catch (e: Exception) {
                call.reject(
                    e.message ?: "No Solana wallet app (Phantom, Solflare, etc.) was found on this device.",
                    "MWA_EXCEPTION",
                )
                return@launch
            }
            when (result) {
                is TransactionResult.Success -> {
                    val signed = result.successPayload?.signedPayloads?.firstOrNull()
                    if (signed == null) {
                        call.reject("Wallet returned no signed transaction")
                        return@launch
                    }
                    val ret = JSObject()
                    ret.put("signedTransaction", Base64.encodeToString(signed, Base64.NO_WRAP))
                    ret.put("authToken", adapter.authToken)
                    call.resolve(ret)
                }
                is TransactionResult.NoWalletFound -> call.reject(
                    "No Solana wallet app (Phantom, Solflare, etc.) was found on this device.",
                    "NO_WALLET_FOUND",
                )
                is TransactionResult.Failure -> call.reject(
                    result.e.message ?: "Wallet signing failed",
                )
            }
        }
    }
}
