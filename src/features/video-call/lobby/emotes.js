export const emotes = ["👋", "👍", "❤️", "😂", "👏", "❓"]
export const emoteDuration = 2500
export const validEmote = id => Number.isInteger(id) && id >= 0 && id < emotes.length
