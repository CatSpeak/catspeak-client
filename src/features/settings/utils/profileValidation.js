export const validatePhoneInput = (phoneNumber, prefix) => {
  if (!phoneNumber) return true;
  const clean = phoneNumber.replace(/[\s\-\(\)]/g, "");
  if (!/^[0-9]+$/.test(clean)) return false;

  if (prefix === "+84") {
    return /^(0?[35789]\d{8})$/.test(clean);
  }
  if (prefix === "+86") {
    return /^(1[3-9]\d{9})$/.test(clean);
  }
  if (prefix === "+1") {
    return /^([2-9]\d{9})$/.test(clean);
  }
  return clean.length >= 7 && clean.length <= 15;
};

export const buildProfilePayload = (editingField, formData, overrides = {}) => {
  const payload = {
    fullName: null,
    username: null,
    nickname: null,
    country: null,
    timeZone: null,
    dateOfBirth: null,
    address: null,
    phoneNumber: null,
    email: null,
    bio: null,
  };

  if (editingField === "fullName") payload.fullName = formData.fullName;
  if (editingField === "username") {
    payload.username = formData.username;
    payload.currentPassword = formData.currentPassword || null;
  }
  if (editingField === "nickname") payload.nickname = formData.nickname;
  if (editingField === "country") payload.country = formData.country;
  if (editingField === "timeZone") payload.timeZone = formData.timeZone;
  if (editingField === "dateOfBirth")
    payload.dateOfBirth = formData.dateOfBirth;
  if (editingField === "address") payload.address = formData.address;
  if (editingField === "email") payload.email = formData.email;

  if (editingField === "personalInfo") {
    payload.fullName = formData.fullName;
    payload.username = formData.username;
    payload.nickname = formData.nickname;
    payload.currentPassword = formData.currentPassword || null;
    payload.country = formData.country;
    payload.timeZone = formData.timeZone;
    payload.dateOfBirth = formData.dateOfBirth || null;
    payload.address = formData.address;
    // Always send a string for bio: "" means delete, null (other fields) means keep.
    payload.bio = formData.bio ?? "";
  }

  if (editingField === "securityInfo") {
    payload.email = formData.email;
    payload.phoneNumber = formData.phoneNumber;
    payload.currentPassword = formData.currentPassword || null;
  }

  return {
    ...payload,
    ...overrides,
  };
};
