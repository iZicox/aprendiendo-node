export interface User {
  id: number
  email: string
  role: "user" | "admin"
  exp: number
}

export interface Product {
  id: number
  sku: string
  stock: number
}

export interface Location {
  id: number
  code: string
  createdAt: string
}

export interface MovementType {
  code: string
  description: string
  sign: 1 | -1
  createdAt: string
}

export interface StockRow {
  productId: number
  locationId: number
  sku: string
  locationCode: string
  quantity: number
}

export interface Page<T> {
  items: T[]
  page: number
  pageSize: number
  total: number
  totalPage: number
}

export interface StockByProduct {
  productId: number
  sku: string
  total: number
}

export interface StockByLocation {
  locationId: number
  locationCode: string
  total: number
}

export interface Movement {
  id: number
  createdAt: string
  quantity: number
  note: string | null
  transferId: string | null
  operationId: number | null
  type: {
    code: string
    name: string
    sign: 1 | -1
  }
  product: {
    id: number
    sku: string
  }
  location: {
    id: number
    name: string
  }
}

export interface TransferMovement {
  id: number
  createdAt: string
  sku: string
  quantity: number
  typeCode: "TRANSFER_OUT" | "TRANSFER_IN" | string
  location: {
    id: number
    code: string
  }
}

export interface MovementSummary {
  code: string
  description: string
  count: number
  units: number
}
