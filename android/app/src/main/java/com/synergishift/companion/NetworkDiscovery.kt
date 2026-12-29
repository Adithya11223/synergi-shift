package com.synergishift.companion

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.InetAddress
import java.net.NetworkInterface
import java.net.URL

object NetworkDiscovery {
    const val DISCOVERY_UDP_PORT = 47823

    private fun isPrivateLan(ip: String): Boolean =
        ip.startsWith("192.168.") || ip.startsWith("10.") ||
            Regex("^172\\.(1[6-9]|2\\d|3[01])\\.").containsMatchIn(ip)

    private fun localBroadcastAddresses(): List<InetAddress> {
        val result = LinkedHashSet<String>()
        result.add("255.255.255.255")
        try {
            val ifaces = NetworkInterface.getNetworkInterfaces() ?: return emptyList()
            for (iface in ifaces) {
                if (!iface.isUp || iface.isLoopback) continue
                for (ifaceAddr in iface.interfaceAddresses) {
                    val bcast = ifaceAddr.broadcast
                    if (bcast is Inet4Address && !bcast.isLoopbackAddress) {
                        bcast.hostAddress?.let { result.add(it) }
                    }
                    val addr = ifaceAddr.address
                    if (addr is Inet4Address && !addr.isLoopbackAddress) {
                        val ip = addr.hostAddress ?: continue
                        if (isPrivateLan(ip)) {
                            val parts = ip.split(".")
                            if (parts.size == 4) {
                                result.add("${parts[0]}.${parts[1]}.${parts[2]}.255")
                            }
                        }
                    }
                }
            }
        } catch (_: Exception) {
        }
        return result.mapNotNull { runCatching { InetAddress.getByName(it) }.getOrNull() }
    }

    private fun localSubnets(): List<String> {
        val prefixes = LinkedHashSet<String>()
        try {
            val ifaces = NetworkInterface.getNetworkInterfaces() ?: return emptyList()
            for (iface in ifaces) {
                if (!iface.isUp || iface.isLoopback) continue
                for (addr in iface.inetAddresses) {
                    if (addr is Inet4Address && !addr.isLoopbackAddress) {
                        val ip = addr.hostAddress ?: continue
                        if (isPrivateLan(ip)) {
                            val parts = ip.split(".")
                            if (parts.size == 4) {
                                prefixes.add("${parts[0]}.${parts[1]}.${parts[2]}")
                            }
                        }
                    }
                }
            }
        } catch (_: Exception) {
        }
        return prefixes.toList()
    }

    private fun pingHost(ip: String, port: Int = 47820, expectedServerId: String? = null): Boolean {
        return try {
            val conn = (URL("http://$ip:$port/api/ping").openConnection() as HttpURLConnection).apply {
                connectTimeout = 320
                readTimeout = 320
                requestMethod = "GET"
            }
            val code = conn.responseCode
            val ok = if (code == 200) {
                if (expectedServerId.isNullOrBlank()) {
                    true
                } else {
                    val text = conn.inputStream.bufferedReader().readText()
                    val json = if (text.startsWith("{")) JSONObject(text) else null
                    json?.optString("serverId") == expectedServerId
                }
            } else false
            conn.disconnect()
            ok
        } catch (_: Exception) {
            false
        }
    }

    /**
     * Ultra-fast Vivo Office Kit-style discovery:
     * 1. Broadcasts UDP probe + listens for PC beacon on port 47823 across ALL
     *    active interfaces (Home Wi-Fi, Phone Mobile Hotspot ap0/wlan1, USB tether).
     * 2. Falls back to parallel HTTP subnet scan on port 47820 if UDP broadcast is blocked.
     */
    private suspend fun discoverViaUdp(port: Int, waitMs: Int = 1800, expectedServerId: String? = null): String? = withContext(Dispatchers.IO) {
        var sock: DatagramSocket? = null
        try {
            sock = DatagramSocket(null).apply {
                reuseAddress = true
                broadcast = true
                soTimeout = 450
                bind(java.net.InetSocketAddress(DISCOVERY_UDP_PORT))
            }
        } catch (_: Exception) {
            // Port already bound; fall back to ephemeral port
            try {
                sock = DatagramSocket().apply {
                    broadcast = true
                    soTimeout = 450
                }
            } catch (_: Exception) {
                return@withContext null
            }
        }

        try {
            val probe = "SYNERGI_DISCOVER".toByteArray(Charsets.UTF_8)
            for (target in localBroadcastAddresses()) {
                try {
                    sock.send(DatagramPacket(probe, probe.size, target, DISCOVERY_UDP_PORT))
                } catch (_: Exception) {
                }
            }

            val buf = ByteArray(1024)
            val deadline = System.currentTimeMillis() + waitMs
            while (System.currentTimeMillis() < deadline) {
                try {
                    val pkt = DatagramPacket(buf, buf.size)
                    sock.receive(pkt)
                    val txt = String(pkt.data, pkt.offset, pkt.length, Charsets.UTF_8).trim()
                    if (txt.startsWith("{")) {
                        val json = JSONObject(txt)
                        if (json.optString("app") == "SYNERGiShift") {
                            val advServerId = json.optString("serverId")
                            if (!expectedServerId.isNullOrBlank() && advServerId != expectedServerId) continue
                            val replyPort = json.optInt("port", port).takeIf { it in 1024..65535 } ?: port
                            val senderIp = pkt.address?.hostAddress?.takeIf { isPrivateLan(it) }
                            val advIp = json.optString("ip").takeIf { isPrivateLan(it) }
                            val chosen = when {
                                senderIp != null && pingHost(senderIp, replyPort, expectedServerId) -> senderIp
                                advIp != null && pingHost(advIp, replyPort, expectedServerId) -> advIp
                                else -> null
                            }
                            if (chosen != null) return@withContext "http://$chosen:$replyPort"
                        }
                    }
                } catch (_: java.net.SocketTimeoutException) {
                    // Re-probe once mid-wait
                } catch (_: Exception) {
                    break
                }
            }
        } finally {
            try { sock.close() } catch (_: Exception) {}
        }
        null
    }

    suspend fun findLaptop(port: Int = 47820, expectedServerId: String? = null): String? = withContext(Dispatchers.IO) {
        // Fast path: UDP beacon works instantly on BOTH Home Wi-Fi and Mobile Hotspot!
        discoverViaUdp(port, expectedServerId = expectedServerId)?.let { return@withContext it }

        // Fallback path: parallel HTTP scan across all active Wi-Fi / Hotspot subnets
        val subnets = localSubnets()
        if (subnets.isEmpty()) return@withContext null

        val semaphore = Semaphore(32)
        for (prefix in subnets) {
            val found = coroutineScope {
                (1..254).map { host ->
                    async {
                        semaphore.withPermit {
                            val candidate = "$prefix.$host"
                            if (pingHost(candidate, port, expectedServerId)) "http://$candidate:$port" else null
                        }
                    }
                }.awaitAll().firstOrNull { it != null }
            }
            if (found != null) return@withContext found
        }
        null
    }
}
