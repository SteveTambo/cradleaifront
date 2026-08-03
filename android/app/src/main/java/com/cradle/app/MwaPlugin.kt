package com.cradle.app

import android.net.Uri
import android.util.Base64
import com.funkatronics.encoders.Base58
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.solana.mobilewalletadapter.clientlib.ActivityResultSender
import com.solana.mobilewalletadapter.clientlib.ConnectionIdentity
import com.solana.mobilewalletadapter.clientlib.MobileWalletAdapter
import com.solana.mobilewalletadapter.clientlib.TransactionResult
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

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

    private fun adapter(authToken: String?): MobileWalletAdapter {
        val existing = walletAdapter
        val adapter = existing ?: MobileWalletAdapter(
            connectionIdentity = ConnectionIdentity(
                identityUri = Uri.parse("https://cradle.app"),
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
        val sender = ActivityResultSender(activity)

        CoroutineScope(Dispatchers.Main).launch {
            val result = adapter.connect(sender)
            when (result) {
                is TransactionResult.Success -> {
                    val account = result.authResult.accounts.firstOrNull()
                    if (account == null) {
                        call.reject("Wallet returned no account")
                        return@launch
                    }
                    val ret = JSObject()
                    ret.put("publicKey", Base58.encodeToString(account.publicKey))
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

        val sender = ActivityResultSender(activity)
        CoroutineScope(Dispatchers.Main).launch {
            try {
                adapter.disconnect(sender)
            } catch (e: Exception) {
                // The wallet app may already consider the session gone (e.g.
                // it was uninstalled, or the token already expired) — either
                // way, local state should still clear, so don't surface this
                // as an error to the JS caller.
            }
            call.resolve()
        }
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
        val sender = ActivityResultSender(activity)

        CoroutineScope(Dispatchers.Main).launch {
            // signTransactions (not signAndSendTransactions): the incoming
            // bytes already carry the backend's fee-payer signature slot
            // filled in (see profilePage.jsx's handleBuyRewards), and the
            // backend itself broadcasts the transaction afterwards. Signing
            // here must only ADD this wallet's signature, never submit.
            val result = adapter.transact(sender) {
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
