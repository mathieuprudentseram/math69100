/**
 * Service pour l'extraction de données de PDFs via l'API OpenAI GPT-4o
 */

import * as pdfjsLib from 'pdfjs-dist';

// Configuration du worker pour pdf.js
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

const OPENAI_API_KEY = process.env.REACT_APP_OPENAI_API_KEY;
const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

// Prompt système optimisé pour l'extraction de bons de commande
const EXTRACTION_PROMPT = `Tu es un assistant spécialisé dans l'extraction de données de bons de commande/livraison/factures.

Analyse ce document (plusieurs pages peuvent être fournies) et extrais les informations suivantes pour CHAQUE ARTICLE/PRODUIT dans la commande :

1. Fournisseur (nom de l'entreprise qui fournit)
2. Référence fournisseur (code article fournisseur)
3. Référence produit (référence constructeur/fabricant)
4. Numéro de commande (numéro du bon)
5. Descriptif (description complète du produit)
6. Quantité (nombre d'unités)
7. Prix unitaire HT (en euros, format: 10.50)
8. Prix livraison HT (0.00 si non mentionné)
9. Prix total HT (en euros)
10. Date de commande (format: DD/MM/YYYY)

RÈGLES IMPORTANTES :
- Si plusieurs articles → crée UNE LIGNE PAR ARTICLE
- Prix avec point décimal (10.50 pas 10,50)
- Si bon de livraison sans prix → mettre 0.00
- Si info manquante → chaîne vide "" (sauf prix/quantité → 0)
- Extraire TOUS les articles du document, ne pas se limiter à quelques exemples
- Faire attention aux sous-totaux et totaux qui ne sont PAS des articles
- Si le document a plusieurs pages, analyser TOUTES les pages

Réponds UNIQUEMENT avec un objet JSON valide suivant ce format exact :
{
  "articles": [
    {
      "fournisseur": "",
      "reference_fournisseur": "",
      "reference_produit": "",
      "numero_commande": "",
      "descriptif": "",
      "quantite": 0,
      "prix_unitaire": 0.00,
      "prix_livraison": 0.00,
      "prix_total": 0.00,
      "date_commande": ""
    }
  ]
}`;

/**
 * Convertit un PDF en images PNG (une par page)
 * @param {File} pdfFile - Le fichier PDF
 * @returns {Promise<string[]>} Tableau d'images en base64
 */
async function pdfToImages(pdfFile) {
  try {
    // Lire le fichier comme ArrayBuffer
    const arrayBuffer = await pdfFile.arrayBuffer();

    // Charger le PDF
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const images = [];

    // Convertir chaque page en image
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);

      // Définir l'échelle pour une bonne qualité
      const scale = 2.0;
      const viewport = page.getViewport({ scale });

      // Créer un canvas
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      canvas.height = viewport.height;
      canvas.width = viewport.width;

      // Rendre la page sur le canvas
      await page.render({
        canvasContext: context,
        viewport: viewport
      }).promise;

      // Convertir le canvas en image base64 PNG
      const imageData = canvas.toDataURL('image/png');
      images.push(imageData);
    }

    return images;
  } catch (error) {
    console.error('Erreur conversion PDF vers images:', error);
    throw new Error(`Impossible de lire le PDF: ${error.message}`);
  }
}

/**
 * Extrait les données d'un PDF via l'API OpenAI
 * @param {File} pdfFile - Le fichier PDF à analyser
 * @returns {Promise<Object>} Les données extraites au format JSON
 */
export async function extractPDFData(pdfFile) {
  if (!OPENAI_API_KEY) {
    throw new Error(
      'Clé API OpenAI manquante. Veuillez configurer REACT_APP_OPENAI_API_KEY dans votre fichier .env'
    );
  }

  if (!pdfFile || pdfFile.type !== 'application/pdf') {
    throw new Error('Le fichier doit être un PDF valide');
  }

  try {
    // Convertir le PDF en images
    console.log(`Conversion du PDF "${pdfFile.name}" en images...`);
    const images = await pdfToImages(pdfFile);
    console.log(`${images.length} page(s) converties en images`);

    // Préparer le contenu du message avec toutes les images
    const messageContent = [
      {
        type: 'text',
        text: `Analyse ce bon de commande (${images.length} page(s)) et extrais toutes les données des articles.`
      }
    ];

    // Ajouter toutes les images
    images.forEach((imageData, index) => {
      messageContent.push({
        type: 'image_url',
        image_url: {
          url: imageData,
          detail: 'high' // Haute résolution pour mieux lire les détails
        }
      });
    });

    // Préparer la requête pour l'API OpenAI
    const requestBody = {
      model: 'gpt-4o',
      messages: [
        {
          role: 'system',
          content: EXTRACTION_PROMPT
        },
        {
          role: 'user',
          content: messageContent
        }
      ],
      max_tokens: 16000, // Augmenté pour gérer les PDFs avec beaucoup d'articles
      temperature: 0.1, // Faible température pour des résultats plus déterministes
      response_format: { type: 'json_object' } // Force la réponse en JSON
    };

    console.log(`Envoi de la requête à OpenAI pour "${pdfFile.name}"...`);

    // Appeler l'API OpenAI
    const response = await fetch(OPENAI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_API_KEY}`
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));

      if (response.status === 401) {
        throw new Error('Clé API OpenAI invalide. Vérifiez votre configuration dans le fichier .env');
      } else if (response.status === 429) {
        throw new Error('Limite de requêtes atteinte. Réessayez dans quelques instants.');
      } else if (response.status === 413) {
        throw new Error('Le fichier PDF est trop volumineux. Limitez-vous à des PDFs de moins de 10 Mo ou avec moins de pages.');
      } else if (response.status === 400) {
        throw new Error(
          `Erreur de requête (400): ${errorData.error?.message || 'Format invalide'}. Vérifiez que votre clé API a accès à GPT-4o.`
        );
      } else {
        throw new Error(
          `Erreur API OpenAI (${response.status}): ${errorData.error?.message || 'Erreur inconnue'}`
        );
      }
    }

    const data = await response.json();
    console.log('Réponse reçue de OpenAI:', data);

    // Vérifier si la réponse a été tronquée
    const finishReason = data.choices?.[0]?.finish_reason;
    if (finishReason === 'length') {
      console.warn('⚠️ ATTENTION: La réponse a été tronquée (trop longue). Augmentez max_tokens ou réduisez le contenu du PDF.');
    }

    // Extraire le contenu JSON de la réponse
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error('Réponse vide de l\'API OpenAI');
    }

    // Parser le JSON
    let extractedData;
    try {
      extractedData = JSON.parse(content);
    } catch (parseError) {
      console.error('Erreur de parsing JSON:', content);
      console.error('Raison d\'arrêt:', finishReason);

      // Si la réponse a été tronquée, essayer de réparer le JSON
      if (finishReason === 'length') {
        console.log('Tentative de réparation du JSON tronqué...');
        try {
          // Tenter de fermer le JSON tronqué
          let repairedContent = content.trim();

          // Si le JSON se termine par une virgule ou un objet incomplet, le fermer
          if (repairedContent.endsWith(',')) {
            repairedContent = repairedContent.slice(0, -1);
          }

          // Compter les accolades ouvertes et fermées
          const openBraces = (repairedContent.match(/{/g) || []).length;
          const closeBraces = (repairedContent.match(/}/g) || []).length;
          const openBrackets = (repairedContent.match(/\[/g) || []).length;
          const closeBrackets = (repairedContent.match(/]/g) || []).length;

          // Ajouter les fermetures manquantes
          for (let i = 0; i < openBrackets - closeBrackets; i++) {
            repairedContent += ']';
          }
          for (let i = 0; i < openBraces - closeBraces; i++) {
            repairedContent += '}';
          }

          extractedData = JSON.parse(repairedContent);
          console.log('✓ JSON réparé avec succès');
        } catch (repairError) {
          console.error('Impossible de réparer le JSON:', repairError);
          throw new Error('La réponse a été tronquée et ne peut pas être réparée. Le PDF contient trop d\'articles. Divisez-le en plusieurs fichiers ou augmentez max_tokens.');
        }
      } else {
        throw new Error('La réponse de l\'API n\'est pas au format JSON valide');
      }
    }

    // Valider la structure des données
    if (!extractedData.articles || !Array.isArray(extractedData.articles)) {
      throw new Error('Format de données invalide: propriété "articles" manquante ou invalide');
    }

    if (extractedData.articles.length === 0) {
      throw new Error('Aucun article trouvé dans le PDF. Le document est peut-être vide ou illisible.');
    }

    // Normaliser les données (s'assurer que tous les champs existent)
    const normalizedArticles = extractedData.articles.map((article, index) => ({
      id: Date.now() + index + Math.random(), // ID unique pour React
      fournisseur: article.fournisseur || '',
      reference_fournisseur: article.reference_fournisseur || '',
      reference_produit: article.reference_produit || '',
      numero_commande: article.numero_commande || '',
      descriptif: article.descriptif || '',
      quantite: parseFloat(article.quantite) || 0,
      prix_unitaire: parseFloat(article.prix_unitaire) || 0,
      prix_livraison: parseFloat(article.prix_livraison) || 0,
      prix_total: parseFloat(article.prix_total) || 0,
      date_commande: article.date_commande || ''
    }));

    console.log(`✓ ${normalizedArticles.length} article(s) extrait(s) de "${pdfFile.name}"`);

    return {
      success: true,
      articles: normalizedArticles,
      filename: pdfFile.name
    };

  } catch (error) {
    console.error(`Erreur lors de l'extraction de "${pdfFile.name}":`, error);

    // Enrichir le message d'erreur si nécessaire
    if (error.message.includes('Failed to fetch')) {
      throw new Error('Impossible de contacter l\'API OpenAI. Vérifiez votre connexion internet.');
    }

    throw error;
  }
}

/**
 * Traite plusieurs PDFs en lot
 * @param {File[]} pdfFiles - Tableau de fichiers PDF
 * @param {Function} onProgress - Callback de progression (fichier actuel, total)
 * @returns {Promise<Object>} Résultats de l'extraction
 */
export async function extractMultiplePDFs(pdfFiles, onProgress) {
  const results = {
    success: [],
    errors: [],
    allArticles: []
  };

  for (let i = 0; i < pdfFiles.length; i++) {
    const file = pdfFiles[i];

    // Notifier la progression
    if (onProgress) {
      onProgress(i + 1, pdfFiles.length, file.name);
    }

    try {
      const result = await extractPDFData(file);
      results.success.push({
        filename: file.name,
        articlesCount: result.articles.length
      });
      results.allArticles.push(...result.articles);
    } catch (error) {
      results.errors.push({
        filename: file.name,
        error: error.message
      });
    }
  }

  return results;
}
