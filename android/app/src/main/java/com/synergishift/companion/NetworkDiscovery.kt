package com.synergishift.companion

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.NetworkInterface
import java.net.URL

object NetworkDiscovery {
    private fun isPrivateLan(ip: String): Boolean =
        ip.startsWith("192.168.") || ip.startsWith("10.") ||
            Regex("^172\\.(1[6-9]|2\\d|3[01])\\.").containsMatchIn(ip)

    private fun localSubnets(): List<String> {
        val prefixes = LinkedHashSet<String>()
        try {
            val ifaces = NetworkInterface.getNetworkInterfaces() ?: return emptyList()
            for (iface in ifaces) {
                if (!iface.isUp || iface.isLoopback) continue
                for (addr in iface.inetAddresses) {
                    if (addr is Inet4Address && !addr.isLoopbackAddress) {
                        val ip = addr.hostAddress ?: continue
                        // Skip carrier-grade NAT (e.g. 100.95.x.x cellular) & link-local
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

    private fun pingHost(ip: String, port: Int = 47820): Boolean {
        return try {
            val conn = (URL("http://$ip:$port/api/ping").openConnection() as HttpURLConnection).apply {
                connectTimeout = 350
                readTimeout = 350
                requestMethod = "GET"
            }
            val ok = conn.responseCode == 200
            conn.disconnect()
            ok
        } catch (_: Exception) {
            false
        }
    }

    /**
     * Scans active private Wi-Fi & Android Hotspot subnets in parallel to auto-locate
     * the SYNERGi Shift desktop server on port 47820.
     */
    suspend fun findLaptop(port: Int = 47820): String? = withContext(Dispatchers.IO) {
        val subnets = localSubnets()
        if (subnets.isEmpty()) return@withContext null

        val semaphore = Semaphore(32)
        for (prefix in subnets) {
            val found = coroutineScope {
                (1..254).map { host ->
                    async {
                        semaphore.withPermit {
                            val candidate = "$prefix.$host"
                            if (pingHost(candidate, port)) "http://$candidate:$port" else null
                        }
                    }
                }.awaitAll().firstOrNull { it != null }
            }
            if (found != null) return@withContext found
        }
        null
    }
}
