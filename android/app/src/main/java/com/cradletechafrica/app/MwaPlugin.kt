package com.cradletechafrica.app

import android.content.Context
import android.content.SharedPreferences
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
private const val PREF_AUTH_TOKEN = "auth_token"
private const val PREF_CLUSTER = "auth_token_cluster"
private const val CLUSTER_MAINNET = "mainnet-beta"

// Solana public keys need to cross to JS as base58 (the standard Solana
// address format). Implemented locally rather than pulled in as a
// dependency (e.g. com.funkatronics.encoders.Base58) — that package is a
// transitive dependency of the MWA client library that isn't reliably
// exposed on the compile classpath, and this is a small, well-understood
// algorithm on its own.
    /**
     * Encodes the given [input] byte array into a Base58 string.
     *
     * This is used for Solana public keys, which are standardly represented as Base58 strings.
     * The implementation is local to avoid transitive dependency issues with the MWA client library.
     *
     * @param input The byte array to encode.
     * @return The Base58 encoded string.
     */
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
 * single app session. That in-memory instance doesn't survive the process
 * being killed, though — which Android does readily to a backgrounded app
 * while the user is over in the wallet app approving something — so every
 * fresh process previously had to run a full authorize() and show the
 * wallet's approval screen again, even for a wallet the user had already
 * approved minutes earlier. That's what made "Buy Tokens" ask to connect
 * again despite the navbar still showing a connected address (the navbar's
 * "connected" state is just localStorage — see Navbar.jsx — it doesn't
 * know whether a live MWA session actually exists in this process).
 *
 * To fix that, a successful authToken is now also persisted in
 * SharedPreferences (native-side only, never exposed to JS), tagged with
 * the cluster it was issued for. On the next connect(), that token is
 * tried via MWA's lightweight reauthorize path (skips the approval screen)
 * before ever falling back to a full authorize. This is the pattern
 * Solana Mobile's own docs recommend. It's deliberately NOT the same thing
 * the old comment here warned against: that was about blindly trusting a
 * JS-persisted token that could be for the wrong cluster (devnet/testnet).
 * This one is scoped to a single constant (Mainnet), stored only natively,
 * and always has a full-authorize fallback if the wallet rejects it (e.g.
 * the user disconnected from the wallet app's side, or reinstalled it).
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

    private val prefs: SharedPreferences
        get() = activity.getSharedPreferences("cradle_mwa", Context.MODE_PRIVATE)

    /**
     * Retrieves the persisted Solana MWA authentication token from [SharedPreferences].
     *
     * Only returns the token if it was issued for the [CLUSTER_MAINNET].
     *
     * @return The persisted auth token, or null if not found or for a different cluster.
     */
    private fun loadPersistedAuthToken(): String? {
        if (prefs.getString(PREF_CLUSTER, null) != CLUSTER_MAINNET) return null
        return prefs.getString(PREF_AUTH_TOKEN, null)
    }

    /**
     * Persists or removes the Solana MWA [authToken] in [SharedPreferences].
     *
     * When saving, it also tags the token with [CLUSTER_MAINNET].
     *
     * @param authToken The token to save, or null to remove the current token.
     */
    private fun persistAuthToken(authToken: String?) {
        if (authToken == null) {
            prefs.edit().remove(PREF_AUTH_TOKEN).remove(PREF_CLUSTER).apply()
        } else {
            prefs.edit()
                .putString(PREF_AUTH_TOKEN, authToken)
                .putString(PREF_CLUSTER, CLUSTER_MAINNET)
                .apply()
        }
    }

    /**
     * Initializes the plugin and registers the [ActivityResultSender].
     *
     * This must be called during [load] to ensure [ActivityResultSender] is registered
     * before the Activity reaches the STARTED state.
     */
    override fun load() {
        super.load()
        activityResultSender = ActivityResultSender(activity)
    }

    // Reuses the plugin-lifetime adapter instance if one already exists in
    // this process. A brand-new instance is seeded with whatever mainnet
    // authToken was last persisted (see connect()) so that signTransaction()
    // also benefits from silent reauthorization if it's ever the first MWA
    // call of a fresh process -- not just connect().
    /**
     * Provides a configured [MobileWalletAdapter] instance.
     *
     * If an instance already exists, it is reused. Otherwise, a new instance is created
     * and seeded with the last persisted mainnet auth token to support silent reauthorization.
     *
     * @return A configured [MobileWalletAdapter].
     */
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
                identityUri = Uri.parse("https://cradlebeta.habixgroup.top/"),
                // Relative icon URI is resolved against the verified identity domain.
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
            it.authToken = loadPersistedAuthToken()
            walletAdapter = it
        }
        return adapter
    }

    /**
     * Establishes a connection with a Solana wallet app.
     *
     * This method attempts to authorize or reauthorize the app with a wallet.
     * If a persisted token exists but fails, it clears the token and retries with a fresh authorization.
     *
     * @param call The Capacitor [PluginCall] containing the request details.
     */
    @PluginMethod
    fun connect(call: PluginCall) {
        val adapter = adapter()
        // connect(sender) is the MWA API intended for a connection-only flow.
        // It returns the library-owned TransactionResult; do not construct a
        // TransactionResult.Failure ourselves.
        val persistedToken = adapter.authToken

        CoroutineScope(Dispatchers.Main).launch {
            val result = try {
                adapter.connect(activityResultSender)
            } catch (e: Exception) {
                call.reject(
                    e.message
                        ?: "No Solana wallet app (Phantom, Solflare, etc.) was found on this device.",
                    "MWA_EXCEPTION",
                )
                return@launch
            }

            if (result is TransactionResult.Failure && persistedToken != null) {
                // A persisted auth token may have been revoked by the wallet.
                // Clear it and retry with a fresh connection. The Failure is
                // produced by MWA itself and is only pattern-matched here.
                persistAuthToken(null)
                adapter.authToken = null

                val retryResult = try {
                    adapter.connect(activityResultSender)
                } catch (e: Exception) {
                    call.reject(
                        e.message
                            ?: "No Solana wallet app (Phantom, Solflare, etc.) was found on this device.",
                        "MWA_EXCEPTION",
                    )
                    return@launch
                }

                resolveConnectResult(call, retryResult)
                return@launch
            }

            resolveConnectResult(call, result)
        }
    }

    /**
     * Processes the [TransactionResult] from a connection attempt and resolves/rejects the [call].
     *
     * If successful, it persists the new auth token and returns the public key and token to JS.
     *
     * @param call The original [PluginCall].
     * @param result The result of the MWA connect operation.
     */
    private fun resolveConnectResult(call: PluginCall, result: TransactionResult<Unit>) {
        when (result) {
            is TransactionResult.Success -> {
                val account = result.authResult.accounts.firstOrNull()
                if (account == null) {
                    call.reject("Wallet returned no account")
                    return
                }
                persistAuthToken(result.authResult.authToken)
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

    /**
     * Disconnects the current wallet session.
     *
     * Clears both the in-memory [walletAdapter] and the persisted auth token.
     *
     * @param call The Capacitor [PluginCall].
     */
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
        // Also clear the persisted token (see connect()) -- otherwise a
        // user who explicitly disconnects would find the very next
        // connect() silently reauthorizing the wallet they just disconnected.
        walletAdapter = null
        persistAuthToken(null)
        call.resolve()
    }

    /**
     * Requests the connected wallet to sign a transaction.
     *
     * Decodes the Base64 transaction provided in the [call], and uses [MobileWalletAdapter.transact]
     * to sign it. Like [connect], it handles stale token reauthorization by retrying on failure.
     *
     * @param call The Capacitor [PluginCall] containing the Base64-encoded 'transaction'.
     */
    @PluginMethod
    fun signTransaction(call: PluginCall) {
        val base64Tx = call.getString("transaction")
        if (base64Tx.isNullOrEmpty()) {
            call.reject("Missing 'transaction' parameter")
            return
        }

        val adapter = adapter()
        val txBytes = Base64.decode(base64Tx, Base64.NO_WRAP)
        // Same rationale as connect(): a persisted mainnet authToken may
        // have been revoked wallet-side (disconnected from the wallet app,
        // wallet reinstalled, etc.) since it was last used. Without this,
        // that surfaces here as a bare TransactionResult.Failure wrapping
        // the wallet's raw JsonRpc20 "authorization request failed"
        // exception, which previously went straight to call.reject() and
        // out to the user as-is (this is the "Buy Tokens" failure toast:
        // MWA's protocol-level error text, not a message this plugin wrote)
        // instead of quietly clearing the stale token and retrying with a
        // full authorize.
        val persistedToken = adapter.authToken

        CoroutineScope(Dispatchers.Main).launch {
            // transact() authorizes/reauthorizes on Mainnet before this
            // lambda. Do not call authorize() here: that previous pattern
            // let transact's default-Devnet authorization run first.
            suspend fun attemptSign() = adapter.transact(activityResultSender) {
                // NOTE (security/compat review, Aug 2026): signTransactions() is
                // marked deprecated under the MWA 2.0 spec, which recommends
                // signAndSendTransactions() instead. This is a deliberate, retained
                // exception, not an oversight: the backend is the broadcaster and
                // fee-payer signer, and it needs the signed-but-unsent transaction
                // back to control broadcast/confirmation/reward-crediting. Do not
                // switch this to signAndSendTransactions() without redesigning that
                // server-side contract. Before shipping, confirm this call path still
                // works against current production Phantom/Solflare/Seed Vault builds.
                signTransactions(arrayOf(txBytes))
            }

            // Same reasoning as connect(): guard against transact() throwing
            // instead of returning TransactionResult.NoWalletFound, so a
            // missing/misbehaving wallet app rejects the JS call rather than
            // crashing the app.
            var result = try {
                attemptSign()
            } catch (e: Exception) {
                call.reject(
                    e.message ?: "No Solana wallet app (Phantom, Solflare, etc.) was found on this device.",
                    "MWA_EXCEPTION",
                )
                return@launch
            }

            if (result is TransactionResult.Failure && persistedToken != null) {
                // Clear the stale token and retry with a full authorize,
                // exactly as connect() does. The Failure is produced by
                // MWA itself and is only pattern-matched here.
                persistAuthToken(null)
                adapter.authToken = null

                result = try {
                    attemptSign()
                } catch (e: Exception) {
                    call.reject(
                        e.message ?: "No Solana wallet app (Phantom, Solflare, etc.) was found on this device.",
                        "MWA_EXCEPTION",
                    )
                    return@launch
                }
            }

            when (val finalResult = result) {
                is TransactionResult.Success -> {
                    val signed = finalResult.successPayload?.signedPayloads?.firstOrNull()
                    if (signed == null) {
                        call.reject("Wallet returned no signed transaction")
                        return@launch
                    }
                    // The wallet may rotate the authToken as part of the
                    // reauthorize this transact() call performed; keep the
                    // persisted copy in sync so the next cold-start connect()
                    // reauthorizes with a token the wallet still recognizes.
                    persistAuthToken(adapter.authToken)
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
                    finalResult.e.message ?: "Wallet signing failed",
                )
            }
        }
    }
}
