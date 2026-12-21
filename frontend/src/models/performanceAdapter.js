const FRENCH_LABEL_BY_KIND = {
  cardio: "Cardio",
  energy: "Énergie",
  endurance: "Endurance",
  strength: "Force",
  speed: "Vitesse",
  intensity: "Intensité",
};

// Compare labels as French text. Keep accents significant while treating
// composed and decomposed characters and case variants as the same axis.
export function axisKey(label) {
  return label.replace(/[\p{Default_Ignorable_Code_Point}\u2800]/gu, "")
    .normalize("NFC").trim().replace(/\s+/gu, " ").toLocaleLowerCase("fr");
}

/**
 * Normalize performance payload and add localized categories.
 * @param {object} rawPerformance
 * @returns {{
 *   userId: number,
 *   kind: Record<string, string>,
 *   data: Array<{ value: number, kind: number }>,
 *   categories: Array<{ labelFr: string, value: number }>
 * }}
 */
export function adaptUserPerformance(rawPerformance) {
  const source = rawPerformance ?? {};
  const rawKind = source.kind ?? {};
  const data = Array.isArray(source.data) ? source.data : [];

  const normalizedData = data.map((item) => ({
    value: Number(item?.value ?? 0),
    kind: Number(item?.kind ?? 0),
  }));

  const categories = normalizedData.map((item) => {
    const kindKey = String(item.kind);
    const kindLabel = String(rawKind[kindKey] ?? "").trim();
    const key = axisKey(kindLabel);
    const labelFr = Object.hasOwn(FRENCH_LABEL_BY_KIND, key)
      ? FRENCH_LABEL_BY_KIND[key]
      : kindLabel;

    return { labelFr, value: item.value };
  });

  return {
    userId: Number(source.userId ?? 0),
    kind: Object.keys(rawKind).reduce((acc, key) => {
      acc[key] = String(rawKind[key] ?? "");
      return acc;
    }, {}),
    data: normalizedData,
    categories,
  };
}
