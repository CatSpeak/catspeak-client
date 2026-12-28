const GOOGLE_AVATAR_URL = /^https:\/\/(?:[a-z0-9-]+\.)*googleusercontent\.com\//i
const GOOGLE_AVATAR_SIZE_SUFFIX = /=s\d+-c$/
const AVATAR_IMAGE_SIZES = [256, 512, 768]

export const getAvatarImageSources = (url) => {
  if (
    typeof url !== "string" ||
    !GOOGLE_AVATAR_URL.test(url) ||
    !GOOGLE_AVATAR_SIZE_SUFFIX.test(url)
  ) {
    return { src: url, srcSet: undefined }
  }

  const withSize = (size) =>
    url.replace(GOOGLE_AVATAR_SIZE_SUFFIX, `=s${size}-c`)

  return {
    src: withSize(512),
    srcSet: AVATAR_IMAGE_SIZES.map((size) => `${withSize(size)} ${size}w`).join(
      ", ",
    ),
  }
}
