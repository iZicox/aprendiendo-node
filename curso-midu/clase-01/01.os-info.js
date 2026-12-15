import os from "node:os"
import si from "systeminformation"

console.log("--- INFORMACION DEL SISTEMA ---")

console.log("Sistema operativo:", os.platform())
console.log("Version:", os.release())
console.log("Arquitectura:", os.arch())
console.log("CPUs:", os.cpus())
console.log("Memoria en uso:", (os.totalmem - os.freemem) / 1024 / 1024)
console.log("Memoria libre:", os.freemem() / 1024 / 1024)
console.log("Memoria total:", os.totalmem() / 1024 / 1024)
console.log("Uptime", os.uptime() / 60 / 60)
;(async () => {
  const { list } = await si.processes()
  const top = list
    .sort((a, b) => b.memRss - a.memRss)
    .slice(0, 10)
    .map((p) => ({
      app: p.name,
      pid: p.pid,
      "mem %": p.mem.toFixed(3),
      "RAM (MB)": (p.memRss / 1024).toFixed(3), // memRss viene en KB
    }))
  console.table(top)
})()
