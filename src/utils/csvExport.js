/**
 * Exporte des données au format CSV avec encodage UTF-8 BOM pour Excel
 * @param {Array} data - Tableau d'objets contenant les données à exporter
 * @param {string} filename - Nom du fichier (sans extension)
 */
export function exportToCSV(data, filename = 'extraction_bons_commande') {
  if (!data || data.length === 0) {
    alert('Aucune donnée à exporter');
    return;
  }

  // Définir les en-têtes du CSV
  const headers = [
    'Fournisseur',
    'Référence fournisseur',
    'Référence produit',
    'Numéro de commande',
    'Descriptif',
    'Quantité de produit',
    'Prix unitaire (HT)',
    'Prix livraison (HT)',
    'Prix total (HT)',
    'Commandé le'
  ];

  // Créer la ligne d'en-tête
let csvContent = headers.join(';') + '\n';
  // Ajouter les lignes de données
  data.forEach(row => {
    const values = [
      escapeCsvValue(row.fournisseur || ''),
      escapeCsvValue(row.reference_fournisseur || ''),
      escapeCsvValue(row.reference_produit || ''),
      escapeCsvValue(row.numero_commande || ''),
      escapeCsvValue(row.descriptif || ''),
      row.quantite || 0,
      formatPrice(row.prix_unitaire),
      formatPrice(row.prix_livraison),
      formatPrice(row.prix_total),
      escapeCsvValue(row.date_commande || '')
    ];
csvContent += values.join(';') + '\n';  });

  // Ajouter le BOM UTF-8 pour que Excel reconnaisse l'encodage
  const BOM = '\uFEFF';
  const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });

  // Créer un lien de téléchargement et le déclencher
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);

  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}_${formatDateForFilename()}.csv`);
  link.style.visibility = 'hidden';

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Nettoyer l'URL
  URL.revokeObjectURL(url);
}

/**
 * Échappe les valeurs pour le format CSV (gère les virgules, guillemets, retours à la ligne)
 */
function escapeCsvValue(value) {
  if (value === null || value === undefined) {
    return '';
  }

  const stringValue = String(value);

  // Si la valeur contient une virgule, guillemet ou retour à la ligne, on l'entoure de guillemets
 if (stringValue.includes(';') || stringValue.includes('"') || stringValue.includes('\n')) {
  // Doubler les guillemets internes
  return `"${stringValue.replace(/"/g, '""')}"`;
}


  return stringValue;
}

/**
 * Formate un prix pour le CSV (format français avec virgule décimale)
 */
function formatPrice(price) {
  if (price === null || price === undefined || price === '') {
    return '0,00';
  }

  const numPrice = typeof price === 'number' ? price : parseFloat(price);

  if (isNaN(numPrice)) {
    return '0,00';
  }

  // Formatter avec 2 décimales et virgule comme séparateur
  return numPrice.toFixed(2).replace('.', ',');
}

/**
 * Génère un timestamp pour le nom de fichier
 */
function formatDateForFilename() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');

  return `${year}${month}${day}_${hours}${minutes}`;
}
