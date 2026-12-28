// @vitest-environment happy-dom
import React, { act, useState } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import PasswordToggleButton from "@/shared/components/ui/inputs/PasswordToggleButton"
import PasswordInput from "@/shared/components/ui/PasswordInput"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import ProfileDrawer from "@/features/user/components/instructor/ProfileDrawer"
import OtpCodeInput from "@/features/user/components/instructor/approved/contact/OtpCodeInput"
import DatePicker from "@/shared/components/ui/inputs/DatePicker"
import Dropdown from "@/shared/components/ui/Dropdown"

// Strip framer-motion animations: happy-dom cancels WAAPI animations on
// teardown and surfaces an AbortError that would fail the whole file.
vi.mock("framer-motion", async (importOriginal) => {
  const actual = await importOriginal()
  const MOTION_ONLY_PROPS = new Set([
    "initial",
    "animate",
    "exit",
    "transition",
    "variants",
    "whileHover",
    "whileTap",
    "whileInView",
    "whileFocus",
    "whileDrag",
    "layout",
    "layoutId",
    "layoutDependency",
    "custom",
    "drag",
    "dragConstraints",
    "onAnimationStart",
    "onAnimationComplete",
    "onUpdate",
  ])
  const StripMotion = React.forwardRef(({ children, ...props }, ref) => {
    const domProps = {}
    for (const [key, value] of Object.entries(props)) {
      if (!MOTION_ONLY_PROPS.has(key)) domProps[key] = value
    }
    return React.createElement("div", { ref, ...domProps }, children)
  })
  StripMotion.displayName = "StripMotion"
  return {
    ...actual,
    motion: new Proxy({}, { get: () => StripMotion }),
    AnimatePresence: ({ children }) =>
      React.createElement(React.Fragment, null, children),
    useReducedMotion: () => true,
  }
})

let container
let root

const mount = async (element) => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root.render(element)
  })
  return container
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
})

afterEach(async () => {
  await act(async () => {
    root?.unmount()
  })
  container?.remove()
  document.body.innerHTML = ""
  root = null
  container = null
})

describe("PasswordToggleButton", () => {
  it("shows the eye icon when hidden, eye-off when visible, and invokes onToggle", async () => {
    const onToggle = vi.fn()
    await mount(<PasswordToggleButton visible={false} onToggle={onToggle} />)

    const button = container.querySelector("button")
    expect(button.getAttribute("aria-pressed")).toBe("false")
    const hiddenLabel = button.getAttribute("aria-label")
    expect(hiddenLabel).toBeTruthy()
    expect(button.getAttribute("title")).toBe(hiddenLabel)
    expect(button.querySelector("svg.lucide-eye")).toBeTruthy()
    expect(button.querySelector("svg.lucide-eye-off")).toBeNull()

    await act(async () => {
      button.click()
    })
    expect(onToggle).toHaveBeenCalledTimes(1)

    await act(async () => {
      root.render(<PasswordToggleButton visible onToggle={onToggle} />)
    })

    expect(button.getAttribute("aria-pressed")).toBe("true")
    const visibleLabel = button.getAttribute("aria-label")
    expect(visibleLabel).toBeTruthy()
    expect(visibleLabel).not.toBe(hiddenLabel)
    expect(button.getAttribute("title")).toBe(visibleLabel)
    expect(button.querySelector("svg.lucide-eye-off")).toBeTruthy()
    expect(button.querySelector("svg.lucide-eye")).toBeNull()
  })
})

describe("PasswordInput", () => {
  it("starts hidden and reveals the password through its accessible toggle", async () => {
    await mount(
      <PasswordInput name="password" value="" onChange={() => {}} />,
    )

    const input = container.querySelector("input")
    const button = container.querySelector("button")
    expect(input.type).toBe("password")
    expect(button.getAttribute("aria-pressed")).toBe("false")
    expect(button.getAttribute("aria-label")).toBeTruthy()
    expect(button.className).toContain("min-h-[44px]")

    await act(async () => {
      button.click()
    })

    expect(input.type).toBe("text")
    expect(button.getAttribute("aria-pressed")).toBe("true")
  })
})

describe("TextInput", () => {
  it("uses the unified password toggle", async () => {
    await mount(
      <TextInput
        id="password"
        type="password"
        value=""
        onChange={() => {}}
      />,
    )

    const input = container.querySelector("input")
    const toggle = container.querySelector("button[aria-pressed]")
    expect(toggle).toBeTruthy()
    expect(input.type).toBe("password")
    expect(toggle.getAttribute("aria-pressed")).toBe("false")

    await act(async () => {
      toggle.click()
    })

    expect(input.type).toBe("text")
    expect(toggle.getAttribute("aria-pressed")).toBe("true")
  })

  it("applies settings radius and focus ring only for the settings focus variant", async () => {
    await mount(
      <TextInput
        id="settings-field"
        value=""
        onChange={() => {}}
        focusVariant="settings"
      />,
    )

    const settingsBox = container.querySelector('[class*="group/input"]')
    expect(settingsBox.className).toContain("rounded-lg")
    expect(settingsBox.className).toContain("focus-within:ring-2")
    expect(settingsBox.className).toContain("focus-within:ring-[#990011]/20")
    expect(settingsBox.className).not.toContain(
      "focus-within:border-[var(--focus-color)]",
    )

    await act(async () => {
      root.render(
        <TextInput
          id="default-field"
          value=""
          onChange={() => {}}
          focusVariant="default"
        />,
      )
    })

    const defaultBox = container.querySelector('[class*="group/input"]')
    expect(defaultBox.className).toContain(
      "focus-within:border-[var(--focus-color)]",
    )
    expect(defaultBox.className).not.toContain("focus-within:ring-2")
  })
})

describe("ProfileDrawer", () => {
  it("applies custom width and destructive secondary styling and fires onSecondary", async () => {
    const onClose = vi.fn()
    const onSecondary = vi.fn()
    const onPrimary = vi.fn()

    await mount(
      <ProfileDrawer
        open
        onClose={onClose}
        title="Edit profile"
        primaryLabel="Save"
        secondaryLabel="Delete"
        secondaryVariant="destructive"
        onSecondary={onSecondary}
        onPrimary={onPrimary}
        widthClassName="sm:w-[672px]"
      />,
    )
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    const dialog = document.querySelector('[role="dialog"]')
    expect(dialog).toBeTruthy()
    expect(dialog.className).toContain("sm:w-[672px]")

    const secondary = Array.from(dialog.querySelectorAll("button")).find(
      (button) => button.textContent.trim() === "Delete",
    )
    expect(secondary).toBeTruthy()
    expect(secondary.className).toContain("bg-red-50")
    expect(secondary.className).toContain("text-red-700")

    await act(async () => {
      secondary.click()
    })
    expect(onSecondary).toHaveBeenCalledTimes(1)
  })
})

describe("OtpCodeInput", () => {
  const OtpHarness = ({ onChange }) => {
    const [value, setValue] = useState("")
    return (
      <OtpCodeInput
        value={value}
        onChange={(next) => {
          setValue(next)
          onChange?.(next)
        }}
        ariaLabel="Verification code"
      />
    )
  }

  const slots = (mounted) =>
    Array.from(mounted.querySelectorAll("[data-active]"))

  it("highlights the active slot on focus, advances on typing and clears on blur", async () => {
    const onChange = vi.fn()
    const mounted = await mount(<OtpHarness onChange={onChange} />)
    const input = mounted.querySelector("input")

    await act(async () => {
      input.focus()
    })

    let active = mounted.querySelectorAll('[data-active="true"]')
    expect(active.length).toBe(1)
    expect(active[0]).toBe(slots(mounted)[0])
    expect(active[0].className).toContain("ring-2")

    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    ).set
    await act(async () => {
      setter.call(input, "1")
      input.dispatchEvent(new Event("input", { bubbles: true }))
    })

    expect(onChange).toHaveBeenCalledWith("1")
    active = mounted.querySelectorAll('[data-active="true"]')
    expect(active.length).toBe(1)
    expect(active[0]).toBe(slots(mounted)[1])

    await act(async () => {
      input.blur()
    })
    expect(mounted.querySelectorAll('[data-active="true"]').length).toBe(0)
  })
})

describe("DatePicker", () => {
  it("renders today with dark mode readable styling and no inline brand text color", async () => {
    await mount(
      <DatePicker
        value=""
        onChange={() => {}}
        aria-label="Pick a date"
      />,
    )

    const trigger = container.querySelector('button[aria-label="Pick a date"]')
    await act(async () => {
      trigger.click()
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    const today = document.querySelector('button[data-today="true"]')
    expect(today).toBeTruthy()
    expect(today.className).toContain("dark:text-red-300")
    expect(today.className).toContain("dark:border-red-400")
    expect(today.style.color || "").not.toMatch(/990011|rgb\(153,\s*0,\s*17\)/i)
  })
})

describe("Dropdown", () => {
  it("uses a full-width menu without the 260px max-width clamp when fullWidth is true", async () => {
    await mount(
      <Dropdown
        options={[{ value: "1", label: "Option 1" }]}
        value=""
        onChange={() => {}}
        fullWidth
        ariaLabel="Pick an option"
      />,
    )

    const trigger = container.querySelector('button[aria-label="Pick an option"]')
    await act(async () => {
      trigger.click()
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    const menu = document.querySelector(".dropdown-portal [data-dropdown-portal]")?.firstElementChild
    expect(menu).toBeTruthy()
    expect(menu.textContent).toContain("Option 1")
    expect(menu.className).toContain("!w-full")
    expect(menu.className).toContain("!max-w-none")
    expect(menu.className).not.toContain("max-w-[260px]")
  })
})
