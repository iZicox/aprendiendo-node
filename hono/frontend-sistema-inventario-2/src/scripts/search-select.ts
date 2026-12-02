import { apiGet, fetchAllPages } from "../lib/api-client"
import { formatNumber, normalizeText } from "../lib/ui"
import type { Location, MovementType, Product } from "../lib/types"

interface SelectOption {
  value: string
  label: string
  hint?: string
  badge?: string
  badgeTone?: "positive" | "neutral"
}

const cache = new Map<string, Promise<SelectOption[]>>()

async function loadOptions(source: string): Promise<SelectOption[]> {
  switch (source) {
    case "products": {
      // includeZeroStock=true: los desplegables (movimientos, filtros)
      // necesitan ver también los productos sin stock.
      const products = await fetchAllPages<Product>(
        "/products?includeZeroStock=true",
      )
      return products.map((product) => ({
        value: String(product.id),
        label: product.sku,
        hint: `Stock total: ${product.stock ?? 0}`,
      }))
    }
    case "locations": {
      const locations = await apiGet<Location[]>("/locations")
      return locations.map((location) => ({
        value: String(location.id),
        label: location.code,
      }))
    }
    case "movement-types": {
      const types = await apiGet<MovementType[]>("/movement-type")
      return types.map((type) => ({
        value: type.code,
        label: type.code,
        hint: type.description,
        badge: type.sign === 1 ? "+" : "−",
      }))
    }
    default:
      return []
  }
}

function getOptions(source: string): Promise<SelectOption[]> {
  let promise = cache.get(source)
  if (!promise) {
    promise = loadOptions(source).catch((error) => {
      cache.delete(source)
      throw error
    })
    cache.set(source, promise)
  }
  return promise
}

export function clearSearchSelectCache(source?: string) {
  if (source) {
    cache.delete(source)
  } else {
    cache.clear()
  }
}

/** Limpia la caché y recarga las opciones de todos los combobox de la página. */
export function refreshSearchSelects(source?: string) {
  clearSearchSelectCache(source)
  document.querySelectorAll<HTMLElement>("search-select").forEach((el) => {
    if (source && el.getAttribute("source") !== source) return

    const select = el as Partial<SearchSelectElement>
    if (typeof select.reload === "function") select.reload()
  })
}

export class SearchSelectElement extends HTMLElement {
  private input!: HTMLInputElement
  private hiddenInput!: HTMLInputElement
  private list!: HTMLUListElement
  private hint!: HTMLParagraphElement
  private clearButton!: HTMLButtonElement
  private options: SelectOption[] = []
  private baseOptions: SelectOption[] = []
  private stockByValue: Map<string, number> | null = null
  private stockLabel = ""
  private filtered: SelectOption[] = []
  private selected: SelectOption | null = null
  private loaded = false
  private loading = false
  private loadPromise: Promise<void> | null = null
  private activeIndex = -1
  private baseHint = ""

  get source(): string {
    return this.getAttribute("source") ?? ""
  }

  get value(): string {
    return this.hiddenInput?.value ?? ""
  }

  set value(value: string) {
    void this.setValue(value)
  }

  connectedCallback() {
    this.render()
    this.bind()
    this.baseHint = this.hint.textContent ?? ""

    const initial = this.getAttribute("value")
    if (initial) void this.setValue(initial)
  }

  private render() {
    const label = this.getAttribute("label") ?? ""
    const placeholder =
      this.getAttribute("placeholder") ?? "Escribe para buscar..."
    const hint = this.getAttribute("hint") ?? "Escribe para filtrar las opciones."
    const name = this.getAttribute("name") ?? ""
    const requiredValue = this.getAttribute("required")
    const required = requiredValue !== null && requiredValue !== "false"
    const inputId = `search-select-${Math.random().toString(36).slice(2)}`

    this.innerHTML = `
      <div class="w-full">
        <label for="${inputId}" class="mb-1.5 block text-sm font-medium text-stone-700">
          ${label}${required ? ' <span class="text-red-500">*</span>' : ""}
        </label>
        <div class="relative">
          <input
            id="${inputId}"
            type="text"
            role="combobox"
            autocomplete="off"
            spellcheck="false"
            aria-autocomplete="list"
            aria-expanded="false"
            aria-controls="${inputId}-list"
            aria-required="${required ? "true" : "false"}"
            placeholder="${placeholder}"
            class="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 pr-10 text-sm text-stone-900 shadow-sm transition placeholder:text-stone-400 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/15 focus:outline-none"
          />
          <button
            type="button"
            tabindex="-1"
            aria-label="Limpiar selección"
            class="absolute inset-y-0 right-0 hidden w-10 place-items-center rounded-r-xl text-stone-400 transition-colors hover:text-stone-700"
          >
            <svg viewBox="0 0 24 24" fill="none" class="size-4" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            </svg>
          </button>
          <ul
            id="${inputId}-list"
            role="listbox"
            class="absolute z-30 mt-1 hidden max-h-64 w-full overflow-auto rounded-xl border border-stone-200 bg-white py-1 shadow-xl shadow-stone-900/10"
          ></ul>
        </div>
        <input type="hidden" name="${name}" value="" />
        <p class="mt-1.5 text-xs text-stone-500">${hint}</p>
      </div>
    `

    this.input = this.querySelector("input[role='combobox']")!
    this.hiddenInput = this.querySelector("input[type='hidden']")!
    this.list = this.querySelector("ul")!
    this.hint = this.querySelector("p")!
    this.clearButton = this.querySelector("button[type='button']")!
  }

  private bind() {
    this.input.addEventListener("focus", () => {
      void this.ensureLoaded()
      this.showList()
    })

    this.input.addEventListener("input", () => {
      if (this.selected && this.input.value !== this.selected.label) {
        this.selected = null
        this.hiddenInput.value = ""
        this.clearButton.classList.add("hidden")
        this.clearButton.classList.remove("grid")
      }
      this.filter(this.input.value)
      this.showList()
    })

    this.input.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown") {
        event.preventDefault()
        this.showList()
        this.moveActive(1)
      } else if (event.key === "ArrowUp") {
        event.preventDefault()
        this.showList()
        this.moveActive(-1)
      } else if (event.key === "Enter") {
        if (this.activeIndex >= 0 && this.filtered[this.activeIndex]) {
          event.preventDefault()
          this.select(this.filtered[this.activeIndex])
        }
      } else if (event.key === "Escape") {
        this.hideList()
      } else if (event.key === "Tab") {
        this.hideList()
      }
    })

    this.input.addEventListener("blur", () => {
      window.setTimeout(() => this.hideList(), 150)
    })

    this.clearButton.addEventListener("click", () => {
      this.clear()
      this.input.focus()
    })

    this.list.addEventListener("mousedown", (event) => {
      event.preventDefault()
    })

    this.list.addEventListener("click", (event) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>(
        "[data-value]",
      )
      if (!target) return

      const option = this.options.find(
        (item) => item.value === target.dataset.value,
      )
      if (option) this.select(option)
    })
  }

  private ensureLoaded(): Promise<void> {
    if (this.loaded) return Promise.resolve()

    if (!this.loadPromise) {
      this.loadPromise = this.load().finally(() => {
        this.loadPromise = null
      })
    }

    return this.loadPromise
  }

  private async load(): Promise<void> {
    this.loading = true
    this.setHint("Cargando opciones...")

    try {
      this.baseOptions = (await getOptions(this.source)).map((option) => ({
        ...option,
      }))
      this.loaded = true
      this.applyStockOverlay()
    } catch (error) {
      console.error("[search-select] No se pudieron cargar las opciones:", error)
      this.setHint("No se pudieron cargar las opciones. Vuelve a intentarlo.")
    } finally {
      this.loading = false
    }
  }

  private filter(query: string) {
    const normalized = normalizeText(query)

    this.filtered = (
      normalized
        ? this.options.filter((option) =>
            normalizeText(`${option.label} ${option.hint ?? ""}`).includes(
              normalized,
            ),
          )
        : this.options
    ).slice(0, 60)

    this.activeIndex = -1
    this.renderList()
  }

  private renderList() {
    this.list.replaceChildren()

    if (!this.loaded) {
      const item = document.createElement("li")
      item.className = "px-3.5 py-2.5 text-sm text-stone-500"
      item.textContent = this.loading ? "Cargando..." : "Escribe para buscar."
      this.list.appendChild(item)
      return
    }

    if (!this.filtered.length) {
      const item = document.createElement("li")
      item.className = "px-3.5 py-2.5 text-sm text-stone-500"
      item.textContent = "No hay coincidencias."
      this.list.appendChild(item)
      return
    }

    this.filtered.forEach((option, index) => {
      const item = document.createElement("li")
      item.role = "option"
      item.dataset.value = option.value
      item.className =
        "flex cursor-pointer items-start justify-between gap-3 px-3.5 py-2.5 text-sm transition-colors hover:bg-amber-50 data-[active=true]:bg-amber-50"

      const text = document.createElement("span")
      text.className = "min-w-0"

      const label = document.createElement("span")
      label.className = "block truncate font-medium text-stone-900"
      label.textContent = option.label
      text.appendChild(label)

      if (option.hint) {
        const hint = document.createElement("span")
        hint.className = "mt-0.5 block truncate text-xs text-stone-500"
        hint.textContent = option.hint
        text.appendChild(hint)
      }

      item.appendChild(text)

      if (option.badge) {
        const badge = document.createElement("span")
        badge.className =
          option.badgeTone === "positive"
            ? "mt-0.5 inline-flex shrink-0 items-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 ring-inset"
            : "mt-0.5 inline-flex shrink-0 items-center rounded-full bg-stone-100 px-2 py-0.5 text-xs font-semibold text-stone-600"
        badge.textContent = option.badge
        item.appendChild(badge)
      }

      item.dataset.active = String(index === this.activeIndex)
      this.list.appendChild(item)
    })
  }

  private moveActive(direction: number) {
    if (!this.filtered.length) return

    this.activeIndex =
      (this.activeIndex + direction + this.filtered.length) %
      this.filtered.length

    this.renderList()
    this.list
      .querySelector<HTMLElement>('[data-active="true"]')
      ?.scrollIntoView({ block: "nearest" })
  }

  private showList() {
    if (!this.loaded && !this.loading) void this.ensureLoaded()
    this.list.classList.remove("hidden")
    this.input.setAttribute("aria-expanded", "true")
    this.renderList()
  }

  private hideList() {
    this.list.classList.add("hidden")
    this.input.setAttribute("aria-expanded", "false")
    this.activeIndex = -1
  }

  private select(option: SelectOption, emit = true) {
    this.selected = option
    this.hiddenInput.value = option.value
    this.input.value = option.label
    this.clearButton.classList.remove("hidden")
    this.clearButton.classList.add("grid")
    this.hideList()
    this.refreshFieldHint()

    if (emit) {
      this.dispatchEvent(
        new CustomEvent("search-select-change", {
          bubbles: true,
          detail: { value: option.value, option },
        }),
      )
    }
  }

  clear(emit = true) {
    this.selected = null
    this.hiddenInput.value = ""
    this.input.value = ""
    this.clearButton.classList.add("hidden")
    this.clearButton.classList.remove("grid")
    this.hideList()
    this.refreshFieldHint()

    if (emit) {
      this.dispatchEvent(
        new CustomEvent("search-select-change", {
          bubbles: true,
          detail: { value: "", option: null },
        }),
      )
    }
  }

  async setValue(value: string) {
    if (!value) {
      this.clear(false)
      return
    }

    await this.ensureLoaded()
    const option = this.options.find((item) => item.value === String(value))
    if (option) this.select(option, false)
  }

  reload() {
    this.loaded = false
    this.options = []
    this.filtered = []
    this.setHint(this.baseHint || "Escribe para filtrar las opciones.")
    void this.ensureLoaded()
  }

  async fillFromText(text: string) {
    const value = text.trim()
    await this.ensureLoaded()

    const exact = this.options.find(
      (option) => option.label.toUpperCase() === value.toUpperCase(),
    )

    if (exact) {
      this.select(exact)
      return true
    }

    this.selected = null
    this.hiddenInput.value = ""
    this.input.value = value
    this.clearButton.classList.toggle("hidden", value.length === 0)
    this.clearButton.classList.toggle("grid", value.length > 0)
    this.filter(value)
    this.showList()
    this.input.focus()

    this.dispatchEvent(
      new CustomEvent("search-select-change", {
        bubbles: true,
        detail: { value: "", option: null },
      }),
    )

    return false
  }

  /**
   * Muestra el stock de un producto en cada opción de almacén.
   * Pasa null para volver al listado normal.
   */
  showLocationStock(
    quantities: Map<string, number> | null,
    productLabel = "",
  ) {
    this.stockByValue = quantities
    this.stockLabel = productLabel

    if (!this.loaded) {
      void this.ensureLoaded()
      return
    }

    this.applyStockOverlay()
  }

  private applyStockOverlay() {
    if (!this.stockByValue) {
      this.options = this.baseOptions
    } else {
      const quantities = this.stockByValue
      this.options = this.baseOptions
        .map((option) => {
          const quantity = quantities.get(option.value) ?? 0
          const amount = formatNumber(quantity)

          return {
            ...option,
            hint: this.stockLabel
              ? `${amount} uds. de ${this.stockLabel}`
              : `${amount} uds.`,
            badge: `${amount} uds.`,
            badgeTone: quantity > 0 ? ("positive" as const) : ("neutral" as const),
          }
        })
        .sort((left, right) => {
          const leftQuantity = quantities.get(left.value) ?? 0
          const rightQuantity = quantities.get(right.value) ?? 0
          if (rightQuantity !== leftQuantity) return rightQuantity - leftQuantity
          return left.label.localeCompare(right.label, "es")
        })
    }

    this.filter(this.selected ? "" : this.input.value)
    this.refreshFieldHint()
  }

  private refreshFieldHint() {
    if (!this.stockByValue) {
      this.setHint(this.baseHint)
      return
    }

    if (this.selected) {
      const quantity = this.stockByValue.get(this.selected.value) ?? 0
      const amount = formatNumber(quantity)
      this.setHint(
        this.stockLabel
          ? `${amount} uds. de ${this.stockLabel} en este almacén.`
          : `${amount} uds. en este almacén.`,
      )
      return
    }

    this.setHint(
      this.stockLabel
        ? `Stock de ${this.stockLabel} en cada almacén. Los que tienen unidades aparecen primero.`
        : "Stock del producto en cada almacén.",
    )
  }

  private setHint(text: string) {
    this.hint.textContent = text
  }
}

if (!customElements.get("search-select")) {
  customElements.define("search-select", SearchSelectElement)
}
