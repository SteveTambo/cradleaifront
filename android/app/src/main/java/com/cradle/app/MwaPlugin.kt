package com.cradle.app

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
import com.solana.mobilewalletadapter.clientlib.RpcCluster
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
 * successful authToken can be reused within a single app session without
 * re-prompting the wallet's approval dialog. Across app restarts, the JS
 * side persists the authToken (localStorage) and passes it back in on each
 * call, so it's restored here too.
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

    private fun adapter(authToken: String?): MobileWalletAdapter {
        val existing = walletAdapter
        val adapter = existing ?: MobileWalletAdapter(
            connectionIdentity = ConnectionIdentity(
                identityUri = Uri.parse("https://cradletechafrica.app"),
                iconUri = Uri.parse("favicon.ico"),
                identityName = "Cradle",
            ),
        ).also { walletAdapter = it }

        if (!authToken.isNullOrEmpty()) {
            adapter.authToken = authToken
        }
        return adapter
    }

    @PluginMethod
    fun connect(call: PluginCall) {
        val adapter = adapter(call.getString("authToken"))

        CoroutineScope(Dispatchers.Main).launch {
            // Using transact { authorize(...) } directly (rather than the
            // adapter.connect() convenience wrapper) so the target cluster is
            // explicit here rather than left to whatever that wrapper defaults
            // to.
            val result = adapter.transact(activityResultSender) {
                authorize(
                    identityUri = Uri.parse("https://cradletechafrica.app"),
                    iconUri = Uri.parse("favicon.ico"),
                    identityName = "Cradle",
                    rpcCluster = RpcCluster.MainnetBeta,
                )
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
        val token = call.getString("authToken")
        if (!token.isNullOrEmpty()) adapter.authToken = token

        // MobileWalletAdapter 2.0.0-alpha5 does not expose a disconnect()
        // API. MWA sessions are effectively ended client-side by discarding
        // the auth token; the next connect() will authorize again if needed.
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

        val adapter = adapter(call.getString("authToken"))
        val txBytes = Base64.decode(base64Tx, Base64.NO_WRAP)

        CoroutineScope(Dispatchers.Main).launch {
            // signTransactions (not signAndSendTransactions): the incoming
            // bytes already carry the backend's fee-payer signature slot
            // filled in (see profilePage.jsx's handleBuyRewards), and the
            // backend itself broadcasts the transaction afterwards. Signing
            // here must only ADD this wallet's signature, never submit.
            val result = adapter.transact(activityResultSender) {
                val token = adapter.authToken
                // rpcCluster must be passed explicitly on every authorize
                // call (reauthorize doesn't take one — it reuses whatever
                // cluster the original authToken was issued for). Left unset
                // on authorize, the client library defaults to a non-mainnet
                // cluster, which caused wallet apps to authorize against
                // testnet/devnet regardless of the RPC endpoint the JS side
                // reads from (VITE_SOLANA_RPC / Helius) — those are
                // unrelated settings.
                if (!token.isNullOrEmpty()) {
                    try {
                        reauthorize(
                            identityUri = Uri.parse("https://cradletechafrica.app"),
                            iconUri = Uri.parse("favicon.ico"),
                            identityName = "Cradle",
                            authToken = token,
                        )
                    } catch (e: Exception) {
                        authorize(
                            identityUri = Uri.parse("https://cradletechafrica.app"),
                            iconUri = Uri.parse("favicon.ico"),
                            identityName = "Cradle",
                            rpcCluster = RpcCluster.MainnetBeta,
                        )
                    }
                } else {
                    authorize(
                        identityUri = Uri.parse("https://cradletechafrica.app"),
                        iconUri = Uri.parse("favicon.ico"),
                        identityName = "Cradle",
                        rpcCluster = RpcCluster.MainnetBeta,
                    )
                }

                signTransactions(arrayOf(txBytes))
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
