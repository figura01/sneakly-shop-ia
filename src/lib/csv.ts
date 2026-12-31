/**
 * Cellule CSV (séparateur « ; ») pour un texte saisi par un client. Un texte qui commence par = + - @ serait
 * exécuté comme une formule par Excel ou LibreOffice : une apostrophe le force en texte.
 */
export function csvText(value: string) {
  const v = /^\s*[=+\-@]/.test(value) || /^[\t\r\n]/.test(value) ? `'${value}` : value;
  return /[";\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}
