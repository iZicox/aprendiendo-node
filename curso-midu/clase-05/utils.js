import fs from "fs"

export function readJson(path) {
  const data = fs.readFileSync(path, "utf-8")
  return JSON.parse(data)
}

export function writeJson(path, data) {
  const buffer = Buffer.from(JSON.stringify(data), "utf-8")
  fs.writeFileSync(path, buffer, "utf-8")
}
