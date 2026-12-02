import type { User } from "./lib/types"

declare global {
  namespace App {
    interface Locals {
      isLoggedIn: boolean
      user: User | null
    }
  }
}

export {}
