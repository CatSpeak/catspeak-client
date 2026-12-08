import React, { useState, useEffect } from "react"
import { Minus, Plus } from "lucide-react"

const NumberStepper = ({
  value,
  onChange,
  min = -Infinity,
  max = Infinity,
  step = 1,
  className = "",
}) => {
  const [localValue, setLocalValue] = useState(value)

  useEffect(() => {
    setLocalValue(value)
  }, [value])

  const handleDecrease = () => {
    const newValue = Math.max(min, Number(value) - step)
    setLocalValue(newValue)
    onChange(newValue)
  }

  const handleIncrease = () => {
    const newValue = Math.min(max, Number(value) + step)
    setLocalValue(newValue)
    onChange(newValue)
  }

  const handleInputChange = (e) => {
    setLocalValue(e.target.value)
  }

  const handleBlur = () => {
    let val = Number(localValue)
    if (isNaN(val)) {
      val = min !== -Infinity ? min : 0
    }
    val = Math.max(min, Math.min(max, val))
    setLocalValue(val)
    onChange(val)
  }

  return (
    <div
      className={`h-14 flex items-center gap-1 border border-border rounded-xl bg-white dark:bg-[#1A1A1A] transition-colors hover:border-[#8e0000] dark:hover:border-[#FF6B6B] focus-within:border-[#8e0000] dark:focus-within:border-[#FF6B6B] ${className}`}
    >
      <button
        type="button"
        onClick={handleDecrease}
        disabled={value <= min}
        className="group w-12 h-12 flex-shrink-0 flex items-center justify-center rounded-full text-[#404040] dark:text-[#CCCCCC] disabled:opacity-30 outline-none"
      >
        <div className="w-10 h-10 flex items-center justify-center rounded-full transition group-hover:bg-[#E6E6E6] group-hover:text-[#111827] dark:group-hover:bg-[#3D3D3D] dark:group-hover:text-white group-disabled:group-hover:bg-transparent">
          <Minus />
        </div>
      </button>

      <input
        type="number"
        value={localValue}
        onChange={handleInputChange}
        onBlur={handleBlur}
        className="flex-1 h-12 text-center outline-none bg-transparent text-gray-900 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
      />

      <button
        type="button"
        onClick={handleIncrease}
        disabled={value >= max}
        className="group w-12 h-12 flex-shrink-0 flex items-center justify-center rounded-full text-[#404040] dark:text-[#CCCCCC] disabled:opacity-30 outline-none"
      >
        <div className="w-10 h-10 flex items-center justify-center rounded-full transition group-hover:bg-[#E6E6E6] group-hover:text-[#111827] dark:group-hover:bg-[#3D3D3D] dark:group-hover:text-white group-disabled:group-hover:bg-transparent">
          <Plus />
        </div>
      </button>
    </div>
  )
}

export default NumberStepper
