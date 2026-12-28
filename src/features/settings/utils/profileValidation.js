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
    country: null,
    timeZone: null,
    dateOfBirth: null,
    address: null,
    phoneNumber: null,
    email: null,
    bio: null,
  };

  if (editingField === "fullName") payload.fullName = formData.fullName;
  if (editingField === "username" || editingField === "credentials") {
    payload.username = formData.username;
    payload.currentPassword = formData.currentPassword || null;
  }
  if (editingField === "country") payload.country = formData.country;
  if (editingField === "timeZone") payload.timeZone = formData.timeZone;
  if (editingField === "dateOfBirth")
    payload.dateOfBirth = formData.dateOfBirth;
  if (editingField === "address") payload.address = formData.address;
  if (editingField === "email") payload.email = formData.email;

  if (editingField === "personalInfo") {
    payload.fullName = formData.fullName;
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

export const formatPhoneWithPrefix = (phonePrefix, phoneNumber) => {
  if (!phoneNumber || !String(phoneNumber).trim()) return "";
  const raw = String(phoneNumber).trim();
  if (raw.startsWith("+")) return raw;

  let prefix = String(phonePrefix || "").trim();
  if (!prefix) return raw;
  if (!prefix.startsWith("+")) prefix = `+${prefix}`;

  if (prefix === "+84" && raw.startsWith("0")) {
    return `${prefix}${raw.replace(/^0+/, "")}`;
  }
  return `${prefix}${raw}`;
};

export const isProfileSectionDirty = (
  section,
  formData,
  profileData,
  parsePhoneData,
  idFiles,
) => {
  if (!profileData || !formData) return false;
  const norm = (v) => String(v ?? "").trim();

  if (section === "personalInfo") {
    const origDob = profileData.dateOfBirth
      ? String(profileData.dateOfBirth).split("T")[0]
      : "";
    const nextDob = formData.dateOfBirth
      ? String(formData.dateOfBirth).split("T")[0]
      : "";
    return (
      norm(formData.fullName) !== norm(profileData.fullName) ||
      norm(formData.country) !== norm(profileData.country) ||
      norm(formData.timeZone || "Asia/Ho_Chi_Minh") !==
        norm(profileData.timeZone || "Asia/Ho_Chi_Minh") ||
      norm(nextDob) !== norm(origDob) ||
      norm(formData.address) !== norm(profileData.address) ||
      norm(formData.bio) !== norm(profileData.bio)
    );
  }

  if (section === "credentials" || section === "username") {
    return norm(formData.username) !== norm(profileData.username);
  }

  if (section === "securityInfo") {
    const emailDirty =
      norm(formData.email).toLowerCase() !==
      norm(profileData.email).toLowerCase();
    const parsed = parsePhoneData
      ? parsePhoneData(profileData.phoneNumber) || {}
      : {};
    const phoneDirty =
      norm(formData.phoneNumber) !== norm(parsed.phoneNumber) ||
      norm(formData.phonePrefix) !== norm(parsed.phonePrefix);
    const idDirty =
      idFiles?.front instanceof File || idFiles?.back instanceof File;
    return emailDirty || phoneDirty || idDirty;
  }

  if (section === "fullName") {
    return norm(formData.fullName) !== norm(profileData.fullName);
  }

  return false;
};
