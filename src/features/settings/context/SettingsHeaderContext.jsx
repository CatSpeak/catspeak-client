import React, { createContext, useContext, useState } from "react"

const SettingsHeaderContext = createContext({
  slotEl: null,
  setSlotEl: () => {},
})

export const SettingsHeaderProvider = ({ children }) => {
  const [slotEl, setSlotEl] = useState(null)
  return (
    <SettingsHeaderContext.Provider value={{ slotEl, setSlotEl }}>
      {children}
    </SettingsHeaderContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useSettingsHeaderSlot = () =>
  useContext(SettingsHeaderContext).slotEl

// eslint-disable-next-line react-refresh/only-export-components
export const useSetSettingsHeaderSlot = () =>
  useContext(SettingsHeaderContext).setSlotEl
