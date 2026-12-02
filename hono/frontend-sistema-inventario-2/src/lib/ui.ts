export type AlertType = "success" | "error" | "info"

const alertClasses: Record<AlertType, string> = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  error: "border-red-200 bg-red-50 text-red-700",
  info: "border-amber-200 bg-amber-50 text-amber-800",
}

const allAlertClasses = Object.values(alertClasses).flatMap((classes) =>
  classes.split(" "),
)

export function setAlert(
  element: HTMLElement | null,
  message: string | null,
  type: AlertType = "info",
) {
  if (!element) return

  element.classList.remove(...allAlertClasses)

  if (!message) {
    element.textContent = ""
    element.classList.add("hidden")
    return
  }

  element.textContent = message
  element.classList.add(...alertClasses[type].split(" "))
  element.classList.remove("hidden")
}

export function setBusy(
  button: HTMLButtonElement | null,
  busy: boolean,
  label?: string,
) {
  if (!button) return

  if (!button.dataset.label) {
    button.dataset.label = button.textContent?.trim() ?? ""
  }

  button.disabled = busy

  if (busy) {
    if (label) button.textContent = label
  } else {
    button.textContent = button.dataset.label
  }
}

export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;"
      case "<":
        return "&lt;"
      case ">":
        return "&gt;"
      case '"':
        return "&quot;"
      case "'":
        return "&#039;"
      default:
        return character
    }
  })
}

export function formatNumber(value: unknown): string {
  const number = Number(value ?? 0)
  if (!Number.isFinite(number)) return "0"
  return new Intl.NumberFormat("es-ES").format(number)
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—"

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date)
}

export function debounce<T extends (...args: never[]) => void>(
  callback: T,
  delay = 200,
): (...args: Parameters<T>) => void {
  let timer: number | undefined

  return (...args: Parameters<T>) => {
    window.clearTimeout(timer)
    timer = window.setTimeout(() => callback(...args), delay)
  }
}

export function queryValue(form: HTMLFormElement, name: string): string {
  return (
    (form.querySelector(`input[name="${name}"]`) as HTMLInputElement | null)
      ?.value ?? ""
  ).trim()
}

export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()
}
