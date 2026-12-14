import z from "zod"

/**
 * GLOBAL SCHEMES
 */
export const idSchema = z.coerce.number().int().positive()
export const idSchemaParam = z.object({ id: idSchema })
export const codeScheme = z.string().trim().min(1).toUpperCase()

/**
 * USER SCHEMES
 */
// se normaliza antes de validar: "  Juan@Mail.COM " se guarda y busca como "juan@mail.com"
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email())
export const emailSchemaParam = z.object({ email: emailSchema })

const passwordScheme = z.string().min(8)
const roleShceme = z.enum(["admin", "user"])

export const createUserSchemeBody = z.object({
  email: emailSchema,
  password: passwordScheme,
})

export const loginUserSchemeBody = createUserSchemeBody

export const passwordSchemeBody = z.object({
  oldPassword: passwordScheme,
  newPassword: passwordScheme,
})

export const roleSchemeBody = z.object({
  role: roleShceme,
})

export const updateRoleSchema = z.object({
  userId: idSchema,
  role: roleShceme,
})

/**
 * LOCATIONS SCHEMES
 */
export const codeSchemeParam = z.object({
  code: codeScheme,
})

export const createLocationBodyScheme = z.object({
  code: codeScheme,
})

/**
 * MOVEMENT TYPE SCHEMES
 */
export const createMovementTypeBodyScheme = z.object({
  code: codeScheme,
  description: z.string().trim().min(1),
  sign: z.coerce.number().refine((v) => v === 1 || v === -1, {
    message: "sign debe ser 1 o -1",
  }),
})

export const updateMovementTypeBodyScheme = z.object({
  description: z.string().trim().min(1),
})

/**
 * PRODUCT SCHEMES
 */

export const newProductSchemaBody = z.object({
  sku: z.string().trim().min(1).toUpperCase(),
})

/**
 * STOCK SCHEMES
 */
const emptyToUndefined = (v: unknown) => (v === "" ? undefined : v)

export const paginationSchema = z.object({
  page: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).default(1),
  ),
  pageSize: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(100).default(20),
  ),
})

// Query del listado de stock: paginacion + busqueda por SKU o descripcion
export const stockListQuerySchema = paginationSchema.extend({
  q: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
})

// Query del listado de productos: paginacion + filtro de stock 0
// includeZeroStock solo acepta "true" o "false"; por defecto es false
export const productListQuerySchema = paginationSchema.extend({
  includeZeroStock: z
    .preprocess(
      emptyToUndefined,
      z.enum(["true", "false"]).transform((v) => v === "true"),
    )
    .default(false),
})

export const locationIdSchemeParam = z.object({
  locationId: idSchema,
})
export const productIdSchemeParam = z.object({
  productId: idSchema,
})
export const productInLocationParam = locationIdSchemeParam.extend(
  productIdSchemeParam.shape,
)
export const skuParam = z.object({
  sku: z.string().trim().min(1).toUpperCase(),
})
/**
 * MOVEMENT SCHEME
 */
export const movementQuery = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    productId: z.coerce.number().int().positive().optional(),
    locationId: z.coerce.number().int().positive().optional(),
    typeCode: z.string().optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  })
  .refine((q) => !q.from || !q.to || q.from < q.to, {
    message: "'from' debe ser anterior a 'to'",
  })
export const transferIdSchemeParam = z.object({
  transferId: z.string().min(1),
})
const queryDateSchema = z.iso.datetime({ offset: true }).pipe(z.coerce.date())

export const movementSummaryQuerySchema = z
  .object({
    from: queryDateSchema,
    to: queryDateSchema,
  })
  .refine(({ from, to }) => from.getTime() < to.getTime(), {
    message: "La fecha 'to' debe ser posterior a 'from'",
    path: ["to"],
  })

export type MovementSummaryQuery = z.output<typeof movementSummaryQuerySchema>

export const newMovementSchemeBody = z.object({
  productId: idSchema,
  locationId: idSchema,
  typeCode: codeScheme,
  quantity: z.coerce.number().int().positive(),
  note: z.string().optional(),
})

export const newTransferSchemeBody = z
  .object({
    productId: z.number().int().positive(),
    fromLocationId: z.number().int().positive(),
    toLocationId: z.number().int().positive(),
    quantity: z.number().int().positive(),
    note: z.string().optional(),
  })
  .refine((d) => d.fromLocationId !== d.toLocationId, {
    message: "El origen y el destino deben ser distintos",
    path: ["toLocationId"],
  })

export type TransferMovement = z.output<typeof newTransferSchemeBody>

/**
 * PROCESS EXCEL
 */

export const exitExcelProcessQuery = z.object({
  note: z.string().optional(),
})
