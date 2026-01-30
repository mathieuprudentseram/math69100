/* eslint-disable no-unused-vars */

import React, { useState, useEffect , useRef } from 'react';
import emailjs from '@emailjs/browser';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { saveData, loadData, loadDataOnce } from './firebase';
import * as XLSX from 'xlsx';
import html2pdf from 'html2pdf.js';

import { PDFDocument } from 'pdf-lib';

import { 
  Users, 
  Calendar, 
  ClipboardList, 
  BarChart3, 
  Settings, 
  Clock,
  TrendingUp,
  AlertCircle,
  CheckCircle,
  Plus,
  ArrowRight,
  ArrowRightCircle,
  ChevronLeft,
  ChevronRight,
  User,
  Edit,
  Save,
  X,
  FileText,
  ChevronUp, 
  ChevronDown,
  Check,
  Edit2,
  Key,
  Mail,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Shield,
  PlayCircle,
  StopCircle,
  Pause ,
   Upload, 
  Play,
  Download, Filter, Printer, Send, Zap, Building, Edit3, Trash2, Search, Phone, MapPin
} from 'lucide-react';






const initializeEmployeeAccess = async () => {
  // Charger les employés depuis Firebase au démarrage (une seule fois)
  const data = await loadDataOnce('employees');
  if (data) {
    const employees = Array.isArray(data) ? data : Object.values(data);
    localStorage.setItem('seram_employees', JSON.stringify(employees));

    const hasAdmin = employees.some(emp =>
      emp.acces?.role === 'admin' && emp.acces?.actif
    );

    if (!hasAdmin) {
      console.warn('Aucun compte admin trouvé !');
    }
  }
};

const DEFAULT_PLANNING_TEMPLATES = {
  CDI: {
    lundi: { type: 'bureau', heures: 8, debut: '08:00', fin: '18:00' },
    mardi: { type: 'bureau', heures: 8, debut: '08:00', fin: '18:00' },
    mercredi: { type: 'bureau', heures: 8, debut: '08:00', fin: '18:00' },
    jeudi: { type: 'bureau', heures: 8, debut: '08:00', fin: '18:00' },
    vendredi: { type: 'bureau', heures: 7, debut: '08:00', fin: '17:00' }
  },
  Alternant: {
    lundi: { type: 'bureau', heures: 7, debut: '08:00', fin: '17:00' },
    mardi: { type: 'bureau', heures: 7, debut: '08:00', fin: '17:00' },
    mercredi: { type: 'bureau', heures: 7, debut: '08:00', fin: '17:00' },
    jeudi: { type: 'bureau', heures: 7, debut: '08:00', fin: '17:00' },
    vendredi: { type: 'bureau', heures: 7, debut: '08:00', fin: '17:00' }
  }
};


// Fonction helper pour calculer la capacité globale
const calculateGlobalCapacity = (employeeId, startDate, endDate, allProjects) => {
  let totalAssigned = 0;
  let taskDetails = [];
  
  // Parcourir tous les projets
  allProjects.forEach(project => {
    const projectTasks = project.tasks?.filter(task => 
      task.employeeId === employeeId &&
      new Date(task.dateDebut) >= startDate &&
      new Date(task.dateDebut) <= endDate
    ) || [];
    
    projectTasks.forEach(task => {
      totalAssigned += task.heuresEstimees || 8;
      taskDetails.push({
        projectId: project.id,
        projectName: project.biReference,
        taskName: task.nom,
        heures: task.heuresEstimees || 8
        
      });
      
    });


    
  });
  
  return { totalAssigned, taskDetails };
};



const LoginPage = ({ onLogin }) => {
  const [credentials, setCredentials] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

const handleLogin = async (e) => {
  e.preventDefault();
  setError('');
  setIsLoading(true);

  console.log('=== DÉBUT DE LA CONNEXION ===');
  console.log('📝 Credentials:', { username: credentials.username, password: '***' });

  try {
    // Charger les employés depuis Firebase
    console.log('🔄 Chargement des employés depuis Firebase...');
    const data = await new Promise((resolve) => {
      loadData('employees', resolve);
    });

    if (!data) {
      console.error('❌ Aucune donnée reçue de Firebase');
      throw new Error('Impossible de charger les données. Vérifiez votre connexion Firebase.');
    }

    const employees = Array.isArray(data) ? data : Object.values(data);
    console.log('✅ Employés chargés:', employees.length, 'employés trouvés');
    
    // Chercher l'employé avec cet email et mot de passe
    console.log('🔍 Recherche de l\'employé...');
    const employee = employees.find(emp => {
      const emailMatch = emp.acces?.email === credentials.username;
      const passwordMatch = emp.acces?.motDePasseTemp === credentials.password;
      const isActive = emp.acces?.actif === true;
      
      console.log(`   Employé: ${emp.prenom} ${emp.nom}`, {
        emailMatch,
        passwordMatch,
        isActive,
        email: emp.acces?.email,
        role: emp.acces?.role
      });
      
      return emailMatch && passwordMatch && isActive;
    });

    if (!employee) {
      console.error('❌ Aucun employé trouvé avec ces identifiants');
      
      // CORRECTION: Log simplifié sans boucle
      console.log('📝 Tentative de connexion échouée enregistrée');
      const failedLog = {
        id: Date.now().toString(),
        attemptedUsername: credentials.username,
        action: 'LOGIN_FAILED',
        timestamp: new Date().toISOString(),
        success: false
      };
      
      // Sauvegarder directement sans recharger
      saveLoginLog(failedLog);

      throw new Error('Identifiants incorrects ou compte inactif');
    }

    console.log('✅ Employé trouvé:', {
      id: employee.id,
      nom: employee.nom,
      prenom: employee.prenom,
      email: employee.acces?.email
    });

    // Extraction du rôle avec logs détaillés
    console.log('🔑 Extraction du rôle...');
    console.log('   employee.acces:', employee.acces);
    console.log('   employee.acces.role (brut):', employee.acces?.role);
    console.log('   Type de role:', typeof employee.acces?.role);
    
    const userRole = employee.acces?.role?.toString().toLowerCase() || 'employee';
    console.log('   ✅ Rôle final attribué:', userRole);

    // Connexion réussie - créer l'objet utilisateur
    const user = {
      username: employee.acces.email,
      role: userRole,
      name: `${employee.prenom} ${employee.nom}`,
      prenom: employee.prenom,
      nom: employee.nom,
      email: employee.email || employee.acces.email,
      employeeId: employee.id,
      loginTime: new Date().toISOString()
    };

    console.log('👤 Objet utilisateur créé:', user);

    // Mettre à jour la dernière connexion de l'employé
    console.log('🔄 Mise à jour de la dernière connexion...');
    const updatedEmployees = employees.map(emp => {
      if (emp.id === employee.id) {
        return {
          ...emp,
          acces: {
            ...emp.acces,
            derniereConnexion: new Date().toISOString()
          }
        };
      }
      return emp;
    });

    // Sauvegarder les employés mis à jour
    console.log('💾 Sauvegarde des employés...');
    saveData('employees', updatedEmployees);
    
    // Log de connexion réussie
    console.log('📝 Enregistrement du log de connexion réussie');
    const loginLog = {
      id: Date.now().toString(),
      employeeId: employee.id,
      employeeName: `${employee.prenom} ${employee.nom}`,
      email: employee.acces.email,
      role: userRole,
      action: 'LOGIN',
      timestamp: new Date().toISOString(),
      success: true
    };
    
    saveLoginLog(loginLog);

    // Stockage local
    console.log('💾 Stockage dans localStorage...');
    localStorage.setItem('seram_user', JSON.stringify(user));
    localStorage.setItem('seram_employees', JSON.stringify(updatedEmployees));
    
    console.log('✅ Données stockées dans localStorage');
    console.log('   seram_user:', JSON.parse(localStorage.getItem('seram_user')));

    // Appeler le callback de connexion
    console.log('🚀 Appel de onLogin avec:', user);
    onLogin(user);
    
    console.log('=== CONNEXION RÉUSSIE ===');

  } catch (error) {
    console.error('❌ ERREUR DE CONNEXION:', error);
    console.error('   Message:', error.message);
    setError(error.message);
  } finally {
    setIsLoading(false);
    console.log('🏁 Fin du processus de connexion');
  }
};

// CORRECTION: Fonction simplifiée qui ne charge PAS les logs existants
const saveLoginLog = (logEntry) => {
  console.log('📝 Sauvegarde du log:', logEntry);
  
  // Charger UNE SEULE FOIS les logs depuis localStorage au lieu de Firebase
  const existingLogsStr = localStorage.getItem('seram_login_logs');
  const existingLogs = existingLogsStr ? JSON.parse(existingLogsStr) : [];
  
  // Ajouter le nouveau log
  existingLogs.push(logEntry);
  
  // Limiter à 500 logs pour éviter la surcharge
  const logsToSave = existingLogs.slice(-500);
  
  // Sauvegarder dans localStorage ET Firebase
  localStorage.setItem('seram_login_logs', JSON.stringify(logsToSave));
  saveData('login_logs', logsToSave);
  
  console.log('   ✅ Log sauvegardé (total:', logsToSave.length, 'logs)');
};

// Fonction helper pour gérer les logs de connexion (utilise loadDataOnce pour éviter boucle infinie)
const logLoginAttempt = async (logEntry) => {
  console.log('📝 Enregistrement du log de connexion:', logEntry);

  const existingLogs = await loadDataOnce('login_logs');
  const logs = existingLogs ?
    (Array.isArray(existingLogs) ? existingLogs : Object.values(existingLogs)) : [];

  console.log('   Logs existants:', logs.length);
  logs.push(logEntry);

  saveData('login_logs', logs);
  console.log('   ✅ Log sauvegardé');
};

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="bg-white p-8 rounded-xl shadow-lg w-full max-w-md">
        <div className="flex items-center justify-center mb-8">
          <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-xl">S</span>
          </div>
          <span className="ml-3 text-2xl font-bold text-gray-900">SERAM Industrie</span>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Email de connexion
            </label>
            <input
              type="email"
              value={credentials.username}
              onChange={(e) => setCredentials({...credentials, username: e.target.value})}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              placeholder="email@exemple.com"
              required
              disabled={isLoading}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Mot de passe
            </label>
            <input
              type="password"
              value={credentials.password}
              onChange={(e) => setCredentials({...credentials, password: e.target.value})}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              placeholder="••••••••"
              required
              disabled={isLoading}
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-2 rounded-lg text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Connexion...
              </>
            ) : (
              'Se connecter'
            )}
          </button>
        </form>

        
      </div>
    </div>
  );
};


const getWeekNumber = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 4 - (d.getDay() || 7));
  const yearStart = new Date(d.getFullYear(), 0, 1);
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return weekNo;
};

const parseWeekRanges = (input) => {
  const weeks = [];
  const parts = input.split(',');
  
  parts.forEach(part => {
    if (part.includes('-')) {
      const [start, end] = part.split('-').map(Number);
      for (let i = start; i <= end; i++) {
        weeks.push(i);
      }
    } else {
      weeks.push(Number(part));
    }
  });
  
  return weeks;
};



// Composant Modal Import CSV pour matériel
const CSVImportModal = ({ isOpen, onClose, onImport, projectId }) => {
  const [csvData, setCsvData] = useState([]);
  const [headers, setHeaders] = useState([]);
  const [detectedSupplier, setDetectedSupplier] = useState('');
  const [mappings, setMappings] = useState({});
  const [step, setStep] = useState('upload');
  const [processedData, setProcessedData] = useState([]);
  const [dragOver, setDragOver] = useState(false);

  const targetFields = {
    nom: 'Nom du matériel',
    fournisseur: 'Fournisseur',
    quantite: 'Quantité',
    prixUnitaire: 'Prix unitaire',
    reference: 'Référence',
    description: 'Description'
  };

  const supplierPatterns = {
    'Rexel': ['Réf Rexel', 'Prix net HT'],
    'Sonepar': ['Ref. sonepar', 'Libellé produit', 'Libell� produit'],
    'Legrand': ['REF LEGRAND', 'DESIGNATION'],
    'Schneider': ['Reference Schneider', 'Product Description']
  };

  const resetModal = () => {
    setCsvData([]);
    setHeaders([]);
    setDetectedSupplier('');
    setMappings({});
    setStep('upload');
    setProcessedData([]);
  };

  const handleFileUpload = (file) => {
    if (!file.name.endsWith('.csv')) {
      alert('Veuillez sélectionner un fichier CSV');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      parseCSV(e.target.result);
    };
    reader.readAsText(file, 'UTF-8');
  };

  const parseCSV = (content) => {
    content = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    
    const firstLine = content.split('\n')[0];
    const delimiters = [';', ',', '\t', '|'];
    let delimiter = ';';
    let maxCount = 0;
    
    delimiters.forEach(d => {
      const regex = new RegExp('\\' + d, 'g');
      const count = (firstLine.match(regex) || []).length;
      if (count > maxCount) {
        maxCount = count;
        delimiter = d;
      }
    });
    
    const parseCSVLine = (line, delimiter) => {
      const result = [];
      let current = '';
      let inQuotes = false;
      
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        
        if (char === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === delimiter && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      
      if (current !== '') {
        result.push(current.trim());
      }
      
      return result;
    };
    
    const lines = content.split('\n').filter(line => line.trim());
    const parsedHeaders = parseCSVLine(lines[0], delimiter);
    setHeaders(parsedHeaders);
    
    const parsedData = [];
    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVLine(lines[i], delimiter);
      const row = {};
      parsedHeaders.forEach((header, index) => {
        row[header] = values[index] || '';
      });
      parsedData.push(row);
    }
    
    setCsvData(parsedData);
    detectSupplier(parsedHeaders);
    
    const autoMappings = {};
    Object.keys(targetFields).forEach(key => {
      autoMappings[key] = suggestMapping(key, parsedHeaders);
    });
    setMappings(autoMappings);
    
    setStep('mapping');
  };

  const detectSupplier = (headersList) => {
    let detected = 'Inconnu';
    
    for (const [supplier, patterns] of Object.entries(supplierPatterns)) {
      const found = patterns.some(pattern => 
        headersList.some(header => header.includes(pattern))
      );
      if (found) {
        detected = supplier;
        break;
      }
    }
    
    setDetectedSupplier(detected);
  };

  const suggestMapping = (fieldKey, headersList) => {
    const mappingSuggestions = {
      nom: ['Libellé produit', 'Libell� produit', 'Description du produit', 'Description', 'Désignation', 'Nom', 'Article'],
      fournisseur: ['Marque', 'Nom du fabricant', 'Fabricant', 'Fournisseur', 'Manufacturer', 'Brand'],
      quantite: ['Quantité', 'Quantit�', 'Qté', 'Qty', 'Quantity'],
      prixUnitaire: ['Prix unitaire', 'Prix net HT', 'Prix', 'Montant', 'Coût'],
      reference: ['Ref. fabricant', 'Référence', 'Réf Fab', 'Réf Rexel', 'Ref. sonepar', 'Code'],
      description: ['Description', 'Notes', 'Détails', 'Commentaire', 'Détails produit', 'Détails du produit', 'Product Details','Libell� produit']
    };
    
    const suggestions = mappingSuggestions[fieldKey] || [];
    
    for (const suggestion of suggestions) {
      for (const header of headersList) {
        const cleanHeader = header.replace(/�/g, 'é');
        const cleanSuggestion = suggestion.replace(/�/g, 'é');
        
        if (cleanHeader.toLowerCase() === cleanSuggestion.toLowerCase()) {
          return header;
        }
      }
    }
    
    for (const suggestion of suggestions) {
      for (const header of headersList) {
        const cleanHeader = header.replace(/�/g, 'é').toLowerCase();
        const cleanSuggestion = suggestion.replace(/�/g, 'é').toLowerCase();
        
        if (cleanHeader.includes(cleanSuggestion) || 
            cleanSuggestion.includes(cleanHeader)) {
          return header;
        }
      }
    }
    
    return '';
  };

  const processImport = () => {
    if (!mappings.nom && !mappings.description) {
      alert("Veuillez mapper au moins le nom ou la description du matériel");
      return;
    }

    const processed = csvData.map((row, index) => {
      const cleanNumber = (value) => {
        if (!value) return 0;
        value = value.toString().replace(/[€$£\s]/g, '');
        value = value.replace(',', '.');
        value = value.replace(/[^\d.-]/g, '');
        return parseFloat(value) || 0;
      };

      const quantite = cleanNumber(row[mappings.quantite]) || 1;
      const prixUnitaire = cleanNumber(row[mappings.prixUnitaire]) || 0;
      
      let nom = row[mappings.nom] || row[mappings.description] || `Article ${index + 1}`;
      nom = nom.replace(/�/g, 'é').replace(/�/g, 'è').replace(/�/g, 'à');
      
      let fournisseur = row[mappings.fournisseur] || '';
      if (detectedSupplier === 'Sonepar' && row['Marque']) {
        fournisseur = row['Marque'];
      } else if (!fournisseur) {
        fournisseur = detectedSupplier;
      }

      return {
        id: Date.now().toString() + '_' + index,
        nom: nom,
        description: row[mappings.description] || '',
        quantite: quantite,
        prixUnitaire: prixUnitaire,
        total: quantite * prixUnitaire,
        fournisseur: fournisseur,
        reference: row[mappings.reference] || '',
        statut: 'a_commander',
        dateCommande: '',
        dateCreation: new Date().toISOString()
      };
    });

    setProcessedData(processed);
    setStep('preview');
  };

  const finalImport = () => {
    onImport(processedData);
    onClose();
    resetModal();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-6xl w-full max-h-[90vh] overflow-hidden">
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-6 flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <FileText className="h-6 w-6" />
              Import CSV Intelligent
            </h2>
            <p className="text-blue-100 text-sm mt-1">
              Étape {step === 'upload' ? '1/3' : step === 'mapping' ? '2/3' : '3/3'}
            </p>
          </div>
          <button
            onClick={() => { onClose(); resetModal(); }}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto" style={{ maxHeight: 'calc(90vh - 100px)' }}>
          {step === 'upload' && (
            <div>
              <div
                className={`border-3 border-dashed rounded-xl p-12 text-center transition-all cursor-pointer
                  ${dragOver ? 'border-blue-500 bg-blue-50' : 'border-gray-300 bg-gray-50 hover:border-gray-400'}`}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  if (e.dataTransfer.files.length > 0) {
                    handleFileUpload(e.dataTransfer.files[0]);
                  }
                }}
                onClick={() => document.getElementById('csvInput').click()}
              >
                <Upload className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-700 mb-2">
                  Glissez-déposez votre fichier CSV ici
                </h3>
                <p className="text-gray-500 mb-4">ou cliquez pour parcourir</p>
                <input
                  id="csvInput"
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files.length > 0) {
                      handleFileUpload(e.target.files[0]);
                    }
                  }}
                />
                <div className="text-sm text-gray-400">
                  Formats supportés : Rexel, Sonepar, Legrand, Schneider et plus...
                </div>
              </div>
            </div>
          )}

          {step === 'mapping' && (
            <div className="space-y-6">
              {detectedSupplier && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-yellow-600" />
                  <span className="text-yellow-800">
                    Fournisseur détecté : <strong>{detectedSupplier}</strong>
                  </span>
                </div>
              )}

              <div>
                <h3 className="text-lg font-semibold mb-4">Configuration du mapping</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Object.entries(targetFields).map(([key, label]) => (
                    <div key={key} className="bg-gray-50 rounded-lg p-4">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        {label}
                      </label>
                      <select
                        value={mappings[key] || ''}
                        onChange={(e) => setMappings({ ...mappings, [key]: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">-- Non mappé --</option>
                        {headers.map((header) => (
                          <option key={header} value={header}>
                            {header}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => { setStep('upload'); resetModal(); }}
                  className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Retour
                </button>
                <button
                  onClick={processImport}
                  className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2"
                >
                  <Check className="h-4 w-4" />
                  Valider et prévisualiser
                </button>
              </div>
            </div>
          )}

          {step === 'preview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-blue-50 rounded-lg p-4">
                  <p className="text-sm text-gray-600">Articles à importer</p>
                  <p className="text-2xl font-bold text-blue-600">{processedData.length}</p>
                </div>
                <div className="bg-green-50 rounded-lg p-4">
                  <p className="text-sm text-gray-600">Montant total</p>
                  <p className="text-2xl font-bold text-green-600">
                    {processedData.reduce((sum, item) => sum + item.total, 0).toFixed(2)}€
                  </p>
                </div>
                <div className="bg-purple-50 rounded-lg p-4">
                  <p className="text-sm text-gray-600">Fournisseur principal</p>
                  <p className="text-2xl font-bold text-purple-600">{detectedSupplier}</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Nom</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Fournisseur</th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">Quantité</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Prix U.</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Total</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {processedData.slice(0, 10).map((item) => (
                      <tr key={item.id}>
                        <td className="px-6 py-4 text-sm">
                          <div className="font-medium text-gray-900">{item.nom}</div>
                          {item.reference && (
                            <div className="text-xs text-gray-500">Réf: {item.reference}</div>
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">{item.fournisseur}</td>
                        <td className="px-6 py-4 text-sm text-center text-gray-900">{item.quantite}</td>
                        <td className="px-6 py-4 text-sm text-right text-gray-900">{item.prixUnitaire.toFixed(2)}€</td>
                        <td className="px-6 py-4 text-sm text-right font-medium">{item.total.toFixed(2)}€</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {processedData.length > 10 && (
                  <div className="text-center py-3 text-gray-500 text-sm">
                    ... et {processedData.length - 10} autres articles
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setStep('mapping')}
                  className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Retour au mapping
                </button>
                <button
                  onClick={finalImport}
                  className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2"
                >
                  <Save className="h-4 w-4" />
                  Importer dans le projet
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};


const Dashboard = () => {
  // États
  const [currentPage, setCurrentPage] = useState('home');
  const [employees, setEmployees] = useState([]);
  const [stats, setStats] = useState({
 
  });
  const [currentUser, setCurrentUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('seram_darkMode');
    return saved === 'true';
  });

  // Appliquer le thème dark/light
  useEffect(() => {
    localStorage.setItem('seram_darkMode', darkMode);
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // 1️⃣ useEffect pour l'authentification
  useEffect(() => {
    initializeEmployeeAccess();

    const savedUser = localStorage.getItem('seram_user');
    if (savedUser) {
      const userData = JSON.parse(savedUser);
      setCurrentUser(userData);
      setIsAuthenticated(true);
      
      // AJOUTER CES LOGS :
      console.log('👤 Dashboard - User chargé:', userData);
      console.log('   Name:', userData.name);
      console.log('   Role:', userData.role);
      console.log('   Is Manager:', userData.role === 'manager' || userData.role === 'admin');
    }
  }, []);


  // 2️⃣ useEffect pour charger les données depuis Firebase (temps réel, SANS saveData dans callbacks)
  useEffect(() => {
    // Charger les employés (temps réel)
    loadData('employees', (data) => {
      if (data) {
        const employeesArray = Array.isArray(data) ? data : Object.values(data);
        setEmployees(employeesArray);
        setStats(prev => ({ ...prev, totalEmployees: employeesArray.length }));
      }
    });

    // Charger les BI (temps réel)
    loadData('bis', (data) => {
      if (data) {
        const bisArray = Array.isArray(data) ? data : Object.values(data);
        const activeBis = bisArray.filter(bi =>
          bi.statut === 'EN COURS' ||
          bi.statut === 'en cours' ||
          bi.statut === 'en_cours'
        );
        setStats(prev => ({
          ...prev,
          totalBis: bisArray.length,
          activeProjects: activeBis.length
        }));
      }
    });

    // Charger les tâches (temps réel)
    loadData('tasks', (data) => {
      if (data) {
        const tasksArray = Array.isArray(data) ? data : Object.values(data);
        const pendingTasks = tasksArray.filter(task => !task.validated);

        const now = new Date();
        const startOfWeek = new Date(now);
        const day = startOfWeek.getDay();
        const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
        startOfWeek.setDate(diff);
        startOfWeek.setHours(0, 0, 0, 0);

        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 6);
        endOfWeek.setHours(23, 59, 59, 999);

        const weekTasks = tasksArray.filter(task => {
          if (!task.date) return false;
          const taskDate = new Date(task.date);
          return taskDate >= startOfWeek && taskDate <= endOfWeek;
        });

        let totalHours = 0;
        weekTasks.forEach(task => {
          if (task.startTime && task.endTime) {
            const start = new Date(`2000-01-01T${task.startTime}:00`);
            const end = new Date(`2000-01-01T${task.endTime}:00`);
            const diffMs = end.getTime() - start.getTime();
            const hours = Math.max(0, diffMs / (1000 * 60 * 60));
            const breakHours = (task.breakTime || 0) / 60;
            totalHours += Math.max(0, hours - breakHours);
          }
        });

        setStats(prev => ({
          ...prev,
          pendingValidations: pendingTasks.length,
          hoursThisWeek: Math.round(totalHours * 10) / 10
        }));
      }
    });
  }, []);

  // Fonctions de gestion de l'authentification
  const handleLogin = (user) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('seram_user');
    setCurrentUser(null);
    setIsAuthenticated(false);
    setCurrentPage('home');
  };

  // Fonctions utilitaires
  const calculateTaskDuration = (startTime, endTime) => {
    const start = new Date(`2000-01-01T${startTime}:00`);
    const end = new Date(`2000-01-01T${endTime}:00`);
    const diffMs = end.getTime() - start.getTime();
    return Math.max(0, diffMs / (1000 * 60 * 60));
  };

  const calculateEffectiveHours = (startTime, endTime, breakTimeMinutes = 0) => {
    const totalHours = calculateTaskDuration(startTime, endTime);
    const breakHours = breakTimeMinutes / 60;
    return Math.max(0, totalHours - breakHours);
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'urgente': return 'bg-red-100 border-red-300 text-red-800';
      case 'haute': return 'bg-orange-100 border-orange-300 text-orange-800';
      case 'normale': return 'bg-blue-100 border-blue-300 text-blue-800';
      case 'basse': return 'bg-gray-100 border-gray-300 text-gray-800';
      default: return 'bg-blue-100 border-blue-300 text-blue-800';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'planifie': return 'bg-gray-100 text-gray-800 border-gray-200';
      case 'en_cours': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'en_retard': return 'bg-red-100 text-red-800 border-red-200';
      case 'termine': return 'bg-green-100 text-green-800 border-green-200';
      case 'suspendu': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'cloture': return 'bg-purple-100 text-purple-800 border-purple-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  // Return conditionnel pour la page de login
  if (!isAuthenticated) {
    return <LoginPage onLogin={handleLogin} />;
  }

  // Composant Modal des Paramètres
  const SettingsModal = () => {
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [passwordError, setPasswordError] = useState('');
    const [passwordSuccess, setPasswordSuccess] = useState('');

    const handleChangePassword = () => {
      setPasswordError('');
      setPasswordSuccess('');

      // Vérifications
      if (!currentPassword || !newPassword || !confirmPassword) {
        setPasswordError('Veuillez remplir tous les champs');
        return;
      }

      if (newPassword.length < 4) {
        setPasswordError('Le nouveau mot de passe doit contenir au moins 4 caractères');
        return;
      }

      if (newPassword !== confirmPassword) {
        setPasswordError('Les mots de passe ne correspondent pas');
        return;
      }

      // Vérifier le mot de passe actuel
      const allEmployees = JSON.parse(localStorage.getItem('seram_employees') || '[]');
      const employee = allEmployees.find(e => e.id === (currentUser.employeeId || currentUser.id));

      if (!employee) {
        setPasswordError('Employé non trouvé');
        return;
      }

      if (employee.acces?.password !== currentPassword) {
        setPasswordError('Mot de passe actuel incorrect');
        return;
      }

      // Mettre à jour le mot de passe
      const updatedEmployees = allEmployees.map(e => {
        if (e.id === employee.id) {
          return {
            ...e,
            acces: {
              ...e.acces,
              password: newPassword
            }
          };
        }
        return e;
      });

      localStorage.setItem('seram_employees', JSON.stringify(updatedEmployees));
      saveData('employees', updatedEmployees);

      setPasswordSuccess('Mot de passe modifié avec succès !');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    };

    if (!showSettings) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className={`${darkMode ? 'bg-gray-800' : 'bg-white'} rounded-xl shadow-2xl w-full max-w-md mx-4 overflow-hidden`}>
          {/* Header */}
          <div className={`px-6 py-4 border-b ${darkMode ? 'border-gray-700 bg-gray-900' : 'border-gray-200 bg-gray-50'}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Settings className={`h-6 w-6 ${darkMode ? 'text-blue-400' : 'text-blue-600'}`} />
                <h2 className={`text-xl font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>Paramètres</h2>
              </div>
              <button
                onClick={() => setShowSettings(false)}
                className={`p-2 rounded-lg transition-colors ${darkMode ? 'hover:bg-gray-700 text-gray-400' : 'hover:bg-gray-200 text-gray-500'}`}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {/* Section Thème */}
            <div>
              <h3 className={`text-sm font-medium mb-3 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                Apparence
              </h3>
              <div className={`p-4 rounded-lg border ${darkMode ? 'border-gray-700 bg-gray-900' : 'border-gray-200 bg-gray-50'}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    {darkMode ? (
                      <div className="p-2 bg-indigo-900 rounded-lg">
                        <svg className="h-5 w-5 text-indigo-300" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
                        </svg>
                      </div>
                    ) : (
                      <div className="p-2 bg-yellow-100 rounded-lg">
                        <svg className="h-5 w-5 text-yellow-600" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" clipRule="evenodd" />
                        </svg>
                      </div>
                    )}
                    <div>
                      <p className={`font-medium ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                        Mode {darkMode ? 'sombre' : 'clair'}
                      </p>
                      <p className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                        {darkMode ? 'Confort pour les yeux' : 'Thème par défaut'}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setDarkMode(!darkMode)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      darkMode ? 'bg-blue-600' : 'bg-gray-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        darkMode ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* Section Mot de passe */}
            <div>
              <h3 className={`text-sm font-medium mb-3 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                Changer le mot de passe
              </h3>
              <div className="space-y-3">
                {/* Mot de passe actuel */}
                <div className="relative">
                  <input
                    type={showCurrentPassword ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Mot de passe actuel"
                    className={`w-full px-4 py-2 pr-10 rounded-lg border transition-colors ${
                      darkMode
                        ? 'bg-gray-900 border-gray-700 text-white placeholder-gray-500 focus:border-blue-500'
                        : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400 focus:border-blue-500'
                    } focus:outline-none focus:ring-1 focus:ring-blue-500`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}
                  >
                    {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {/* Nouveau mot de passe */}
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Nouveau mot de passe"
                    className={`w-full px-4 py-2 pr-10 rounded-lg border transition-colors ${
                      darkMode
                        ? 'bg-gray-900 border-gray-700 text-white placeholder-gray-500 focus:border-blue-500'
                        : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400 focus:border-blue-500'
                    } focus:outline-none focus:ring-1 focus:ring-blue-500`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {/* Confirmer mot de passe */}
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirmer le nouveau mot de passe"
                  className={`w-full px-4 py-2 rounded-lg border transition-colors ${
                    darkMode
                      ? 'bg-gray-900 border-gray-700 text-white placeholder-gray-500 focus:border-blue-500'
                      : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400 focus:border-blue-500'
                  } focus:outline-none focus:ring-1 focus:ring-blue-500`}
                />

                {passwordError && (
                  <p className="text-red-500 text-sm">{passwordError}</p>
                )}
                {passwordSuccess && (
                  <p className="text-green-500 text-sm">{passwordSuccess}</p>
                )}

                <button
                  onClick={handleChangePassword}
                  className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors"
                >
                  Modifier le mot de passe
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Fonctions qui ont besoin de currentUser
  const hasPermission = (module) => {
    if (!currentUser) return false;
    
    const permissions = {
      admin: ['home', 'employees', 'bi-management', 'planning', 'projects', 'validation', 'reports', 'settings','pointage','electrical-analyzer','open-tickets','pdf-cleaner'],
      manager: ['home', 'bi-management','planning', 'projects','pointage','electrical-analyzer','open-tickets','pdf-cleaner'],
      employee: ['home', 'planning','pointage','electrical-analyzer','open-tickets','pdf-cleaner']
    };
    
    return permissions[currentUser.role]?.includes(module);
  };

  const getAvailableModules = () => {
     const allModules = [
    { id: 'employees', title: 'Gestion des Employés', icon: Users, color: 'blue' },
    { id: 'bi-management', title: 'Gestion des BI', icon: FileText, color: 'green' },
    { id: 'planning', title: 'Planification', icon: Calendar, color: 'purple' },
    { id: 'pointage', title: 'Pointage', icon: Clock, color: 'indigo' },
    { id: 'open-tickets', title: 'Tickets Disponibles', icon: AlertCircle, color: 'orange' },
    { id: 'electrical-analyzer', title: 'Analyseur Électrique', icon: Zap, color: 'purple' },

    { id: 'pdf-cleaner', title: 'Nettoyeur PDF Solidworks', icon: FileText, color: 'blue' },
    { id: 'projects', title: 'Suivi des Projets', icon: ClipboardList, color: 'purple' },
    { id: 'validation', title: 'Validation des Heures', icon: CheckCircle, color: 'orange' },
    { id: 'reports', title: 'Rapports', icon: TrendingUp, color: 'gray' }
  ];

    return allModules.filter(module => hasPermission(module.id));
  };

  // Gestion des employés
  const EmployeeManagement = () => {
  const [employees, setEmployees] = useState([]);
  const [isAddingEmployee, setIsAddingEmployee] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    id: '', 
    nom: '', 
    prenom: '', 
    email: '', 
    telephone: '', 
    statut: 'CDI', 
    dateEmbauche: '', 
    notes: '',
    semainesPresence: '',
    acces: {
      email: '',
      motDePasseTemp: '',
      actif: false,
      dateCreation: '',
      derniereConnexion: null,
      doitChangerMdp: true,
      role: 'employee' // AJOUT du rôle par défaut
    },
    managedBy: "manager-id-123" // ← ID du manager qui gère cet employé
  });

  // SUPPRIMEZ cette fonction locale qui cause le conflit
  // const saveData = async (collection, data) => {
  //   console.log(`Saving to ${collection}:`, data);
  //   return Promise.resolve();
  // };

  // Chargement initial des employés depuis Firebase (temps réel, SANS saveData)
  useEffect(() => {
    loadData('employees', (data) => {
      if (data) {
        const employeesArray = Array.isArray(data) ? data : Object.values(data);
        setEmployees(employeesArray);
        localStorage.setItem('seram_employees', JSON.stringify(employeesArray));
      }
    });
  }, []);

  const saveEmployees = (updatedEmployees) => {
    setEmployees(updatedEmployees);
    
    // Sauvegarder dans localStorage d'abord (backup immédiat)
    localStorage.setItem('seram_employees', JSON.stringify(updatedEmployees));
    
    // Puis sauvegarder dans Firebase (utilisez la fonction importée, pas une locale)
    saveData('employees', updatedEmployees)
      .then(() => {
        console.log("Employés sauvegardés dans Firebase avec succès");
      })
      .catch(err => {
        console.error("Erreur lors de la sauvegarde dans Firebase:", err);
        alert("Les données ont été sauvegardées localement. Vérifiez votre connexion Firebase.");
      });
  };

  const resetForm = () => {
    setFormData({ 
      id: '', 
      nom: '', 
      prenom: '', 
      email: '', 
      telephone: '', 
      statut: 'CDI', 
      dateEmbauche: '', 
      notes: '',
      semainesPresence: '',
      acces: {
        email: '',
        motDePasseTemp: '',
        actif: false,
        dateCreation: '',
        derniereConnexion: null,
        doitChangerMdp: true,
        role: 'employee' // AJOUT du rôle par défaut
      }
    });
    setIsAddingEmployee(false);
    setEditingEmployee(null);
    setShowPassword(false);
  };

  // Génération de mot de passe sécurisé
  const generatePassword = () => {
    const length = 12;
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
    let password = "";
    for (let i = 0; i < length; i++) {
      password += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    setFormData({
      ...formData,
      acces: {
        ...formData.acces,
        motDePasseTemp: password
      }
    });
  };

  // Vérification de l'unicité de l'email d'accès
  const isEmailUnique = (email, currentEmployeeId = null) => {
    return !employees.some(emp => 
      emp.acces?.email === email && emp.id !== currentEmployeeId
    );
  };

  const handleSaveEmployee = () => {
    if (!formData.nom.trim() || !formData.prenom.trim()) {
      alert('Le nom et prénom sont obligatoires');
      return;
    }

    // Vérification de l'email d'accès si un accès est configuré
    if (formData.acces.email && !isEmailUnique(formData.acces.email, formData.id)) {
      alert('Cet email d\'accès est déjà utilisé par un autre employé');
      return;
    }

    // Si un accès est créé, ajouter la date de création et le rôle par défaut
    if (formData.acces.email && formData.acces.motDePasseTemp) {
      if (!formData.acces.dateCreation) {
        formData.acces.dateCreation = new Date().toISOString();
      }
      if (!formData.acces.role) {
        formData.acces.role = 'employee';
      }
    }

    const updatedEmployees = [...employees];
    if (editingEmployee !== null) {
      // Garder l'ancien mot de passe si pas de nouveau
      const existingEmployee = employees[editingEmployee];
      if (!formData.acces.motDePasseTemp && existingEmployee.acces?.motDePasseTemp) {
        formData.acces.motDePasseTemp = existingEmployee.acces.motDePasseTemp;
      }
      // Garder le rôle existant si non modifié
      if (existingEmployee.acces?.role && !formData.acces.role) {
        formData.acces.role = existingEmployee.acces.role;
      }
      updatedEmployees[editingEmployee] = { ...formData };
    } else {
      updatedEmployees.push({ ...formData, id: Date.now().toString() });
    }

    saveEmployees(updatedEmployees);
    resetForm();
  };

  const handleEditEmployee = (index) => {
    const employee = employees[index];
    setFormData({
      ...employee,
      acces: employee.acces || {
        email: '',
        motDePasseTemp: '',
        actif: false,
        dateCreation: '',
        derniereConnexion: null,
        doitChangerMdp: true,
        role: 'employee'
      }
    });
    setEditingEmployee(index);
    setIsAddingEmployee(true);
  };

  const handleDeleteEmployee = (index) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer cet employé ?')) {
      const updatedEmployees = employees.filter((_, i) => i !== index);
      saveEmployees(updatedEmployees);
    }
  };

  // Activation/désactivation rapide d'un accès
  const toggleAccess = (index) => {
    const updatedEmployees = [...employees];
    if (updatedEmployees[index].acces) {
      updatedEmployees[index].acces.actif = !updatedEmployees[index].acces.actif;
      saveEmployees(updatedEmployees);
    }
  };

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Users className="h-8 w-8 text-blue-600" />
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Gestion des Employés</h1>
              <p className="text-gray-600">
                SERAM Industrie - {employees.length} employé(s) | 
                {' '}{employees.filter(e => e.acces?.actif).length} accès actif(s)
              </p>
            </div>
          </div>
          
          {!isAddingEmployee && (
            <button
              onClick={() => setIsAddingEmployee(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
            >
              <Plus className="h-5 w-5" />
              <span>Nouvel Employé</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Liste des Employés</h2>
              
              {employees.length === 0 ? (
                <div className="text-center py-12">
                  <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">Aucun employé enregistré</p>
                  <p className="text-sm text-gray-400">Cliquez sur "Nouvel Employé" pour commencer</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {employees.map((employee, index) => (
                    <div key={employee.id} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="flex items-center space-x-3 mb-2">
                            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                              <span className="text-blue-600 font-semibold">
                                {employee.prenom?.[0]}{employee.nom?.[0]}
                              </span>
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <h3 className="font-semibold text-gray-900">
                                  {employee.prenom} {employee.nom}
                                </h3>
                                {employee.acces?.email && (
                                  <div className="flex items-center gap-1">
                                    {employee.acces.actif ? (
                                      <Shield className="h-4 w-4 text-green-600" title="Accès actif" />
                                    ) : (
                                      <Shield className="h-4 w-4 text-gray-400" title="Accès inactif" />
                                    )}
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center gap-2 mt-1">
                                <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${
                                  employee.statut === 'CDI' ? 'bg-green-100 text-green-800' : 'bg-orange-100 text-orange-800'
                                }`}>
                                  {employee.statut}
                                </span>
                                {employee.acces?.email && (
                                  <button
                                    onClick={() => toggleAccess(index)}
                                    className={`px-2 py-1 rounded-full text-xs font-medium transition-colors ${
                                      employee.acces.actif 
                                        ? 'bg-green-100 text-green-700 hover:bg-green-200' 
                                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                    }`}
                                  >
                                    {employee.acces.actif ? (
                                      <span className="flex items-center gap-1">
                                        <Unlock className="h-3 w-3" /> Accès actif
                                      </span>
                                    ) : (
                                      <span className="flex items-center gap-1">
                                        <Lock className="h-3 w-3" /> Accès inactif
                                      </span>
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-gray-600 ml-13">
                            {employee.email && (
                              <div className="flex items-center gap-1">
                                <Mail className="h-3 w-3" />
                                {employee.email}
                              </div>
                            )}
                            {employee.telephone && <div>📞 {employee.telephone}</div>}
                            {employee.dateEmbauche && (
                              <div>📅 Embauché le {new Date(employee.dateEmbauche).toLocaleDateString('fr-FR')}</div>
                            )}
                            {employee.acces?.email && (
                              <div className="flex items-center gap-1 text-blue-600">
                                <Key className="h-3 w-3" />
                                {employee.acces.email}
                              </div>
                            )}
                          </div>
                        </div>
                        
                        <div className="flex space-x-2">
                          <button
                            onClick={() => handleEditEmployee(index)}
                            className="text-blue-600 hover:text-blue-800 p-1"
                            title="Modifier"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteEmployee(index)}
                            className="text-red-600 hover:text-red-800 p-1"
                            title="Supprimer"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {isAddingEmployee && (
            <div className="lg:col-span-1">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 sticky top-6">
                {/* En-tête du formulaire */}
                <div className="p-6 border-b border-gray-200">
                  <h2 className="text-xl font-semibold text-gray-900">
                    {editingEmployee !== null ? 'Modifier l\'Employé' : 'Nouvel Employé'}
                  </h2>
                </div>
                
                <div className="p-6 space-y-6 max-h-[calc(100vh-200px)] overflow-y-auto">
                  {/* Section Informations personnelles */}
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wider">
                      Informations personnelles
                    </h3>
                    
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Prénom *</label>
                        <input
                          type="text"
                          value={formData.prenom}
                          onChange={(e) => setFormData({...formData, prenom: e.target.value})}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Nom *</label>
                        <input
                          type="text"
                          value={formData.nom}
                          onChange={(e) => setFormData({...formData, nom: e.target.value})}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Email personnel</label>
                      <input
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({...formData, email: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Téléphone</label>
                      <input
                        type="tel"
                        value={formData.telephone}
                        onChange={(e) => setFormData({...formData, telephone: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Statut</label>
                      <select
                        value={formData.statut}
                        onChange={(e) => setFormData({...formData, statut: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="CDI">CDI</option>
                        <option value="Alternant">Alternant</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Date d'Embauche</label>
                      <input
                        type="date"
                        value={formData.dateEmbauche}
                        onChange={(e) => setFormData({...formData, dateEmbauche: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>

                    {formData.statut === 'Alternant' && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Semaines de présence</label>
                        <input
                          type="text"
                          placeholder="Ex: 1,3,5,7,9 ou 1-10,15-20"
                          value={formData.semainesPresence || ''}
                          onChange={(e) => setFormData({...formData, semainesPresence: e.target.value})}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        />
                        <p className="text-xs text-gray-400 mt-1">Format: numéros de semaine séparés par des virgules ou plages</p>
                      </div>
                    )}

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                      <textarea
                        value={formData.notes}
                        onChange={(e) => setFormData({...formData, notes: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        rows="3"
                        placeholder="Notes additionnelles..."
                      />
                    </div>
                  </div>

                  {/* Section Accès au système */}
                  <div className="space-y-4 border-t pt-4">
                    <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wider flex items-center gap-2">
                      <Shield className="h-4 w-4" />
                      Accès au système
                    </h3>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Email de connexion
                      </label>
                      <input
                        type="email"
                        value={formData.acces.email}
                        onChange={(e) => setFormData({
                          ...formData,
                          acces: {...formData.acces, email: e.target.value}
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="email@exemple.com"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        L'email utilisé pour se connecter au système
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Mot de passe temporaire
                      </label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <input
                            type={showPassword ? "text" : "password"}
                            value={formData.acces.motDePasseTemp}
                            onChange={(e) => setFormData({
                              ...formData,
                              acces: {...formData.acces, motDePasseTemp: e.target.value}
                            })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10"
                            placeholder="••••••••"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={generatePassword}
                          className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg flex items-center gap-1 transition-colors"
                          title="Générer un mot de passe"
                        >
                          <Key className="h-4 w-4" />
                          Générer
                        </button>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        L'employé devra changer ce mot de passe à la première connexion
                      </p>
                    </div>

                  <div>
<label className="block text-sm font-medium text-gray-700 mb-1">
  Rôle utilisateur
</label>
<select
  value={formData.acces.role || 'employee'}
  onChange={(e) => setFormData({
    ...formData,
    acces: {...formData.acces, role: e.target.value}
  })}
  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
>
  <option value="employee">Employé</option>
  <option value="manager">Manager</option>
  <option value="admin">Administrateur</option>
</select>
<p className="text-xs text-gray-500 mt-1">
  Admin: accès total | Manager: gestion équipe | Employé: accès limité
</p>
</div>

                    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="actif"
                          checked={formData.acces.actif}
                          onChange={(e) => setFormData({
                            ...formData,
                            acces: {...formData.acces, actif: e.target.checked}
                          })}
                          className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                        />
                        <label htmlFor="actif" className="text-sm font-medium text-gray-700">
                          Compte actif
                        </label>
                      </div>
                      {formData.acces.actif ? (
                        <span className="text-xs text-green-600 flex items-center gap-1">
                          <Unlock className="h-3 w-3" /> Accès autorisé
                        </span>
                      ) : (
                        <span className="text-xs text-gray-500 flex items-center gap-1">
                          <Lock className="h-3 w-3" /> Accès bloqué
                        </span>
                      )}
                    </div>

                    {formData.acces.dateCreation && (
                      <div className="text-xs text-gray-500 text-center">
                        Accès créé le {new Date(formData.acces.dateCreation).toLocaleDateString('fr-FR')}
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions du formulaire */}
                <div className="p-6 border-t border-gray-200">
                  <div className="flex space-x-3">
                    <button
                      onClick={handleSaveEmployee}
                      className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center justify-center space-x-2 transition-colors"
                    >
                      <Save className="h-4 w-4" />
                      <span>{editingEmployee !== null ? 'Modifier' : 'Ajouter'}</span>
                    </button>
                    <button
                      onClick={resetForm}
                      className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Section statistiques des accès */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Statistiques des accès</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">{employees.length}</div>
              <div className="text-sm text-gray-600">Total employés</div>
            </div>
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <div className="text-2xl font-bold text-green-600">
                {employees.filter(e => e.acces?.actif).length}
              </div>
              <div className="text-sm text-gray-600">Accès actifs</div>
            </div>
            <div className="text-center p-4 bg-gray-50 rounded-lg">
              <div className="text-2xl font-bold text-gray-600">
                {employees.filter(e => e.acces?.email && !e.acces?.actif).length}
              </div>
              <div className="text-sm text-gray-600">Accès inactifs</div>
            </div>
            <div className="text-center p-4 bg-orange-50 rounded-lg">
              <div className="text-2xl font-bold text-orange-600">
                {employees.filter(e => !e.acces?.email).length}
              </div>
              <div className="text-sm text-gray-600">Sans accès</div>
            </div>
          </div>
        </div>
      </div>
    );
  };
  // Gestion des BI - VERSION AMÉLIORÉE
  const BIManagementPage = ({ user }) => {
    const [bis, setBis] = useState([]);
    const [clients, setClients] = useState([]);
    const [isAddingBI, setIsAddingBI] = useState(false);
    const [isAddingClient, setIsAddingClient] = useState(false);
    const [editingBI, setEditingBI] = useState(null);
    const [showClientsModal, setShowClientsModal] = useState(false);
    const [activeTab, setActiveTab] = useState('tous');
    const [searchTerm, setSearchTerm] = useState('');
    const [expandedClients, setExpandedClients] = useState({});

    // États pour la sidebar style Asana
    const [selectedClient, setSelectedClient] = useState(null);
    const [expandedSections, setExpandedSections] = useState({ bi: true, ticket: true });
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

    // États pour l'import BI depuis Google Sheet
    const [showBIImportModal, setShowBIImportModal] = useState(false);
    const [googleSheetBIs, setGoogleSheetBIs] = useState([]);
    const [selectedImportClient, setSelectedImportClient] = useState('');
    const [hoveredBI, setHoveredBI] = useState(null);
    const [isLoadingBIs, setIsLoadingBIs] = useState(false);
    const [isAddingTicket, setIsAddingTicket] = useState(false);
    const [ticketToConvert, setTicketToConvert] = useState(null); // Ticket en cours de conversion

    const [biForm, setBiForm] = useState({
      reference: '', clientId: '', description: '', type: 'BI', notes: '',
      budget: '', tempsAlloue: '', prixMateriel: '',
      statut: 'planifie', pourcentageAvancement: 0,
      dateDebut: '', dateFinPrevue: '', devisNumber: ''
    });
    const [clientForm, setClientForm] = useState({
      nom: '', email: '', telephone: '', adresse: '', notes: ''
    });
    const isManager = user?.role === 'manager' || user?.role === 'admin';
  
  console.log('🔧 BIManagementPage - User:', user?.name);
  console.log('🔧 BIManagementPage - Role:', user?.role);
  console.log('🔧 BIManagementPage - Is Manager:', isManager);

  // Fonction pour recalculer l'avancement de tous les projets (localement seulement, pas de saveData pour éviter boucles)
  const updateAllProjectsProgress = (bisArray) => {
    const updatedBis = bisArray.map(bi => {
      // Charger les tâches du projet depuis localStorage
      // La clé correspond à l'ID du projet qui est `proj-${bi.id}`
      const savedSubTasks = localStorage.getItem(`seram_subtasks_proj-${bi.id}`);
      if (savedSubTasks) {
        try {
          const tasks = JSON.parse(savedSubTasks);
          const totalTasks = tasks.length;
          const completedTasks = tasks.filter(t => t.statut === 'termine').length;
          const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

          // Mettre à jour uniquement si le progrès a changé
          if (bi.pourcentageAvancement !== progress) {
            console.log(`📊 Mise à jour avancement ${bi.reference}: ${progress}%`);
            return { ...bi, pourcentageAvancement: progress };
          }
        } catch (error) {
          console.error('Erreur lors du calcul de l\'avancement pour', bi.reference, error);
        }
      }
      return bi;
    });

    // Mettre à jour l'état local seulement (pas de saveData pour éviter boucle infinie)
    const hasChanges = updatedBis.some((bi, index) => bi.pourcentageAvancement !== bisArray[index].pourcentageAvancement);
    if (hasChanges) {
      console.log('✅ Mise à jour locale des pourcentages d\'avancement');
      setBis(updatedBis);
      localStorage.setItem('seram_bis', JSON.stringify(updatedBis));
      // Note: saveData n'est pas appelé ici pour éviter les boucles infinies
      // L'avancement sera sauvegardé dans Firebase lors de la prochaine action utilisateur
    }
  };

    useEffect(() => {
  // Charger les BIs (temps réel, SANS saveData)
  loadData('bis', (data) => {
    if (data) {
      const bisArray = Array.isArray(data) ? data : Object.values(data);
      setBis(bisArray);
      localStorage.setItem('seram_bis', JSON.stringify(bisArray));
      setTimeout(() => updateAllProjectsProgress(bisArray), 500);
    }
  });

  // Charger les clients (temps réel, SANS saveData)
  loadData('clients', (data) => {
    if (data) {
      const clientsArray = Array.isArray(data) ? data : Object.values(data);
      setClients(clientsArray);
      localStorage.setItem('seram_clients', JSON.stringify(clientsArray));
    }
  });
}, []);

    const saveBIs = (data) => { 
  setBis(data); 
  // Firebase
  saveData('bis', data);
  // Garde localStorage en backup
  localStorage.setItem('seram_bis', JSON.stringify(data)); 
  setStats(prev => ({...prev, totalBis: data.length}));
};
    const saveClients = (data) => {
  setClients(data);
  // Firebase
  saveData('clients', data);
  // Garde localStorage en backup
  localStorage.setItem('seram_clients', JSON.stringify(data));
};

    // État pour le chargement Google Sheet
    const [isLoadingGoogleSheet, setIsLoadingGoogleSheet] = useState(false);

    // Fonction pour récupérer les clients depuis Google Sheet
    const fetchClientsFromGoogleSheet = async () => {
      setIsLoadingGoogleSheet(true);
      try {
        const SHEET_ID = '1VljV3QpX40Y3k2qg8pr0xd-BlbvlSyGowq0kC-dXutY';
        const GID_CLIENTS = '1639083390';
        // Utiliser export direct pour ignorer les filtres
        const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID_CLIENTS}`;

        console.log('📊 Fetching Google Sheet:', url);
        const response = await fetch(url);
        if (!response.ok) throw new Error('Erreur lors de la récupération du Google Sheet');

        const csvText = await response.text();
        console.log('📊 CSV reçu:', csvText.substring(0, 200));

        // Parser le CSV - colonne A = noms des clients
        const lines = csvText.split('\n');
        const newClients = [];

        // Récupérer les clients existants depuis localStorage pour comparaison
        const existingClientsData = localStorage.getItem('seram_clients');
        const existingClients = existingClientsData ? JSON.parse(existingClientsData) : [];
        console.log('📊 Clients existants:', existingClients.length);

        for (let i = 0; i < lines.length; i++) {
          // Nettoyer la ligne et extraire la première colonne
          let line = lines[i].trim();
          if (!line) continue;

          // Gérer les guillemets CSV
          let nom = line.split(',')[0];
          nom = nom.replace(/^"|"$/g, '').trim(); // Enlever les guillemets

          if (!nom || nom.toLowerCase() === 'nom' || nom.toLowerCase() === 'client' || nom.toLowerCase() === 'clients') {
            continue; // Ignorer les en-têtes
          }

          // Vérifier si le client existe déjà (par nom)
          const existingClient = existingClients.find(c => c.nom?.toLowerCase() === nom.toLowerCase());

          if (existingClient) {
            newClients.push(existingClient); // Garder le client existant avec son ID
          } else {
            // Créer un nouveau client avec un ID unique
            newClients.push({
              id: `client-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              nom: nom,
              email: '',
              telephone: '',
              adresse: '',
              notes: '',
              dateCreation: new Date().toISOString(),
              source: 'google-sheet'
            });
          }
        }

        console.log('📊 Clients à sauvegarder:', newClients.length, newClients);

        if (newClients.length > 0) {
          // Sauvegarder directement
          setClients(newClients);
          localStorage.setItem('seram_clients', JSON.stringify(newClients));
          saveData('clients', newClients);

          console.log('✅ Clients sauvegardés:', newClients.length);
          alert(`${newClients.length} client(s) importé(s) depuis Google Sheet`);
        } else {
          alert('Aucun client trouvé dans le Google Sheet');
        }

      } catch (error) {
        console.error('❌ Erreur Google Sheet:', error);
        alert('Erreur lors de la récupération des clients. Vérifiez que le Google Sheet est accessible en lecture publique.');
      } finally {
        setIsLoadingGoogleSheet(false);
      }
    };

    // Fonction pour récupérer les BI depuis Google Sheet (onglet "Liste BI")
    const fetchBIsFromGoogleSheet = async () => {
      setIsLoadingBIs(true);
      try {
        const SHEET_ID = '1VljV3QpX40Y3k2qg8pr0xd-BlbvlSyGowq0kC-dXutY';
        const GID_LISTE_BI = '188451122';
        // Utiliser export direct pour ignorer les filtres
        const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID_LISTE_BI}`;

        console.log('📋 Fetching BIs from Google Sheet:', url);
        const response = await fetch(url);
        if (!response.ok) throw new Error('Erreur lors de la récupération du Google Sheet');

        const csvText = await response.text();
        console.log('📋 CSV BI reçu:', csvText.substring(0, 300));

        // Parser le CSV
        // Colonnes: A=BI, B=Devis/Budget, C=Client, D=Description, F=Statut, P=Date ouverture
        const lines = csvText.split('\n');
        const importedBIs = [];

        for (let i = 1; i < lines.length; i++) { // Commence à 1 pour ignorer l'en-tête
          let line = lines[i].trim();
          if (!line) continue;

          // Parser la ligne CSV (gère les guillemets et virgules dans les champs)
          const columns = parseCSVLine(line);

          let reference = columns[0]?.replace(/^"|"$/g, '').trim();
          const budget = columns[1]?.replace(/^"|"$/g, '').trim();
          const clientNom = columns[2]?.replace(/^"|"$/g, '').trim();
          const description = columns[3]?.replace(/^"|"$/g, '').trim();
          const statutFacture = columns[5]?.replace(/^"|"$/g, '').trim().toLowerCase(); // Colonne F = index 5
          const dateOuverture = columns[15]?.replace(/^"|"$/g, '').trim(); // Colonne P = index 15

          if (!reference) continue;

          // Formater la référence: si c'est juste un nombre (2507), ajouter le préfixe BI0 -> BI02507
          if (/^\d+$/.test(reference)) {
            reference = `BI0${reference}`;
          }

          // Ignorer les BI facturés
          if (statutFacture === 'facturé' || statutFacture === 'facture') continue;

          // Vérifier si ce BI existe déjà dans l'application
          const existsInApp = bis.some(b => b.reference?.toLowerCase() === reference.toLowerCase());

          importedBIs.push({
            reference,
            budget: budget || '',
            clientNom: clientNom || '',
            description: description || '',
            dateOuverture: dateOuverture || '',
            statutFacture: statutFacture || '',
            existsInApp
          });
        }

        console.log('📋 BIs importés:', importedBIs.length);
        setGoogleSheetBIs(importedBIs);

      } catch (error) {
        console.error('❌ Erreur Google Sheet BIs:', error);
        alert('Erreur lors de la récupération des BI. Vérifiez que l\'onglet "Liste BI" existe et est accessible.');
      } finally {
        setIsLoadingBIs(false);
      }
    };

    // Fonction helper pour parser une ligne CSV correctement
    const parseCSVLine = (line) => {
      const result = [];
      let current = '';
      let inQuotes = false;

      for (let i = 0; i < line.length; i++) {
        const char = line[i];

        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          result.push(current);
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current); // Ajouter le dernier champ
      return result;
    };

    // Fonction pour sélectionner un BI depuis le Google Sheet
    const handleSelectGoogleSheetBI = (bi) => {
      // Trouver le client correspondant par nom
      const matchingClient = clients.find(c =>
        c.nom?.toLowerCase() === bi.clientNom?.toLowerCase()
      );

      // Remplir le formulaire
      setBiForm({
        reference: bi.reference,
        clientId: matchingClient?.id || '',
        description: bi.description,
        type: 'BI',
        notes: '',
        budget: bi.budget?.replace(/[^\d.,]/g, '') || '', // Enlever les symboles € etc.
        tempsAlloue: '',
        prixMateriel: '',
        statut: 'en_cours',
        pourcentageAvancement: 0,
        dateDebut: bi.dateOuverture ? formatDateForInput(bi.dateOuverture) : new Date().toISOString().split('T')[0],
        dateFinPrevue: ''
      });

      // Fermer la modal d'import et ouvrir le formulaire
      setShowBIImportModal(false);
      setIsAddingBI(true);
    };

    // Fonction helper pour formater la date
    const formatDateForInput = (dateStr) => {
      if (!dateStr) return '';
      // Essayer différents formats de date
      const parts = dateStr.split(/[\/\-\.]/);
      if (parts.length === 3) {
        // Format DD/MM/YYYY ou DD-MM-YYYY
        if (parts[0].length <= 2) {
          return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
        }
        // Format YYYY-MM-DD
        return dateStr;
      }
      return '';
    };

    // Ouvrir la modal d'import BI
    const openBIImportModal = async () => {
      setShowBIImportModal(true);
      setSelectedImportClient('');
      await fetchBIsFromGoogleSheet();
    };

    // Filtrer les BI par client sélectionné
    const getFilteredGoogleSheetBIs = () => {
      if (!selectedImportClient) return googleSheetBIs;
      return googleSheetBIs.filter(bi =>
        bi.clientNom?.toLowerCase() === selectedImportClient.toLowerCase()
      );
    };

    // Obtenir la liste unique des clients depuis les BI Google Sheet
    const getUniqueClientsFromBIs = () => {
      const uniqueClients = [...new Set(googleSheetBIs.map(bi => bi.clientNom).filter(Boolean))];
      return uniqueClients.sort();
    };

    const handleSaveBI = () => {
  if (!biForm.reference || !biForm.clientId) { 
    alert('Référence et client requis'); 
    return; 
  }
  
  const client = clients.find(c => c.id === biForm.clientId);
  
  if (editingBI) {
    // Mise à jour du BI existant
    const updatedBis = bis.map(bi => 
      bi.id === editingBI.id ? {
        ...biForm, 
        clientNom: client?.nom || 'Client inconnu',
        dateModification: new Date().toISOString()
      } : bi
    );
    saveBIs(updatedBis);
  } else {
    // Nouveau BI
    const newBI = { 
      ...biForm, 
      id: Date.now().toString(), 
      dateCreation: new Date().toISOString(),
      clientNom: client?.nom || 'Client inconnu'
    };
    saveBIs([...bis, newBI]);
    
    // AJOUTER : Créer automatiquement le projet correspondant
    const newProject = {
      id: `proj-${newBI.id}`,
      biId: newBI.id,
      biReference: newBI.reference,
      client: newBI.clientNom,
      title: `Projet ${newBI.reference}`,
      description: newBI.description || '',
      statut: newBI.statut || 'planifie',
      priority: 'normale',
      budget: newBI.budget || '0',
      budgetReel: 0,
      tempsAlloue: newBI.tempsAlloue || '0',
      heuresReelles: 0,
      prixMateriel: newBI.prixMateriel || '0',
      pourcentageAvancement: newBI.pourcentageAvancement || 0,
      dateDebut: newBI.dateDebut || new Date().toISOString().split('T')[0],
      dateFinPrevue: newBI.dateFinPrevue || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      dateFinReelle: '',
      createdAt: new Date().toISOString()
    };
    
    // Sauvegarder le nouveau projet
    const existingProjects = localStorage.getItem('seram_projects');
    const projects = existingProjects ? JSON.parse(existingProjects) : [];
    projects.push(newProject);
    localStorage.setItem('seram_projects', JSON.stringify(projects));
    saveData('projects', projects);
  }
  
  resetBIForm();
};

    const resetBIForm = () => {
      setBiForm({ 
        reference: '', clientId: '', description: '', type: 'BI', notes: '',
        budget: '', tempsAlloue: '', prixMateriel: '', 
        statut: 'planifie', pourcentageAvancement: 0,
        dateDebut: '', dateFinPrevue: ''
      });
      setIsAddingBI(false);
      setEditingBI(null);
    };

    const handleEditBI = (bi) => {
      setBiForm({
        ...bi,
        budget: bi.budget || '',
        tempsAlloue: bi.tempsAlloue || '',
        prixMateriel: bi.prixMateriel || '',
        statut: bi.statut || 'planifie',
        pourcentageAvancement: bi.pourcentageAvancement || 0,
        dateDebut: bi.dateDebut || '',
        dateFinPrevue: bi.dateFinPrevue || ''
      });
      setEditingBI(bi);
      setIsAddingBI(true);
      // Charger les BIs depuis Google Sheet pour permettre le changement de référence
      fetchBIsFromGoogleSheet();
    };

    const handleSaveClient = () => {
      if (!clientForm.nom.trim()) { 
        alert('Le nom du client est requis'); 
        return; 
      }
      
      const newClient = { 
        ...clientForm, 
        id: Date.now().toString(), 
        dateCreation: new Date().toISOString() 
      };
      
      saveClients([...clients, newClient]);
      setClientForm({ nom: '', email: '', telephone: '', adresse: '', notes: '' });
      setIsAddingClient(false);
    };

    const getStatusBadgeColor = (statut) => {
      switch (statut) {
        case 'planifie': return 'bg-gray-100 text-gray-800 border-gray-200';
        case 'en_cours': return 'bg-blue-100 text-blue-800 border-blue-200';
        case 'suspendu': return 'bg-orange-100 text-orange-800 border-orange-200';
        case 'termine': return 'bg-green-100 text-green-800 border-green-200';
        case 'cloture': return 'bg-purple-100 text-purple-800 border-purple-200';
        default: return 'bg-gray-100 text-gray-800 border-gray-200';
      }
    };

    const getStatusLabel = (statut) => {
      switch (statut) {
        case 'planifie': return 'Planifié';
        case 'en_cours': return 'En cours';
        case 'suspendu': return 'Suspendu';
        case 'termine': return 'Terminé';
        case 'cloture': return 'Clôturé';
        default: return 'Inconnu';
      }
    };

    // Grouper les BI par client et inclure TOUS les clients
    const getClientGroups = () => {
      const clientMap = {};

      // D'abord, ajouter TOUS les clients (même sans BI)
      clients.forEach(client => {
        clientMap[client.id] = {
          id: client.id,
          name: client.nom || 'Client sans nom',
          bis: [],
          tickets: [],
          totalItems: 0,
          bisEnCours: 0,
          ticketsEnCours: 0
        };
      });

      // Ensuite, associer les BI aux clients
      bis.forEach(bi => {
        const clientId = bi.clientId || 'unknown';

        // Si le client n'existe pas dans la map, le créer
        if (!clientMap[clientId]) {
          clientMap[clientId] = {
            id: clientId,
            name: bi.clientNom || 'Client non défini',
            bis: [],
            tickets: [],
            totalItems: 0,
            bisEnCours: 0,
            ticketsEnCours: 0
          };
        }

        if (bi.type === 'Ticket') {
          clientMap[clientId].tickets.push(bi);
          if (bi.statut !== 'cloture' && bi.statut !== 'termine') clientMap[clientId].ticketsEnCours++;
        } else {
          clientMap[clientId].bis.push(bi);
          if (bi.statut !== 'cloture' && bi.statut !== 'termine') clientMap[clientId].bisEnCours++;
        }
        clientMap[clientId].totalItems++;
      });

      // Convertir en tableau et trier par nombre de BI/TI EN COURS (pas les clôturés)
      return Object.values(clientMap).sort((a, b) => {
        const aEnCours = a.bisEnCours + a.ticketsEnCours;
        const bEnCours = b.bisEnCours + b.ticketsEnCours;
        if (bEnCours !== aEnCours) return bEnCours - aEnCours;
        return a.name.localeCompare(b.name);
      });
    };

    const clientGroups = getClientGroups();

    // Basculer l'état d'une section (BI ou Ticket)
    const toggleSection = (section) => {
      setExpandedSections(prev => ({
        ...prev,
        [section]: !prev[section]
      }));
    };

    // Sélectionner un client
    const handleClientSelect = (clientId) => {
      setSelectedClient(clientId === selectedClient ? null : clientId);
      setExpandedSections({ bi: true, ticket: true }); // Réouvrir les sections
    };

    // Obtenir les BI du client sélectionné
    const getSelectedClientData = () => {
      if (!selectedClient) return { bis: [], tickets: [] };
      const client = clientGroups.find(c => c.id === selectedClient);
      return client || { bis: [], tickets: [] };
    };

    // Statistiques globales
    const stats = {
      totalBis: bis.filter(b => b.type !== 'Ticket').length,
      totalTickets: bis.filter(b => b.type === 'Ticket').length,
      bisEnCours: bis.filter(b => b.type !== 'Ticket' && b.statut !== 'cloture' && b.statut !== 'termine').length,
      ticketsEnCours: bis.filter(b => b.type === 'Ticket' && b.statut !== 'cloture' && b.statut !== 'termine').length,
      clotures: bis.filter(b => b.statut === 'cloture' || b.statut === 'termine').length,
      budgetTotal: bis.filter(b => b.statut !== 'cloture').reduce((sum, b) => sum + parseFloat(b.budget || 0), 0)
    };

    return (
      <div className="space-y-4">
        {/* Barre d'actions rapide */}
        {isManager && (
          <div className="flex items-center justify-end space-x-3">
            <button
              onClick={fetchClientsFromGoogleSheet}
              disabled={isLoadingGoogleSheet}
              className="bg-gray-600 hover:bg-gray-700 disabled:bg-gray-400 text-white px-4 py-2 rounded-lg flex items-center space-x-2"
            >
              {isLoadingGoogleSheet ? (
                <>
                  <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Chargement...</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  <span>Actualiser clients</span>
                </>
              )}
            </button>
            <button
              onClick={openBIImportModal}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2"
            >
              <FileText className="h-4 w-4" />
              <span>Nouveau BI</span>
            </button>
            <button
              onClick={() => {
                // Trouver le dernier numéro de ticket et incrémenter
                const tickets = bis.filter(b => b.type === 'Ticket');
                const maxNum = tickets.reduce((max, t) => {
                  const num = parseInt(t.reference?.replace(/\D/g, '')) || 0;
                  return num > max ? num : max;
                }, 0);
                const nextNum = maxNum + 1;

                setBiForm({
                  reference: `TI${nextNum}`, clientId: '', description: '', type: 'Ticket', notes: '',
                  budget: '', tempsAlloue: '', prixMateriel: '',
                  statut: 'en_cours', pourcentageAvancement: 0,
                  dateDebut: new Date().toISOString().split('T')[0], dateFinPrevue: ''
                });
                setIsAddingTicket(true);
              }}
              className="bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2"
            >
              <AlertCircle className="h-4 w-4" />
              <span>Nouveau Ticket</span>
            </button>
          </div>
        )}

        {/* Modal Formulaire nouveau/modification BI avec sélection Google Sheet */}
        {(isAddingBI || showBIImportModal) && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-semibold text-gray-900">
                  {editingBI ? 'Modifier le BI' : 'Nouveau BI'}
                </h3>
                <button onClick={() => { resetBIForm(); setShowBIImportModal(false); }} className="text-gray-400 hover:text-gray-600">
                  <X className="h-6 w-6" />
                </button>
              </div>

              {/* Liste des BI avec descriptions */}
              <div className="mb-4">
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium text-gray-700">
                    {editingBI ? 'Changer de BI (optionnel)' : 'Sélectionner un BI'}
                  </label>
                  <span className="text-xs text-gray-500">
                    {googleSheetBIs.filter(bi => editingBI ? true : !bi.existsInApp).filter(bi => {
                      if (!biForm.clientId) return true;
                      const selectedClient = clients.find(c => c.id === biForm.clientId);
                      return bi.clientNom?.toLowerCase() === selectedClient?.nom?.toLowerCase();
                    }).length} BI disponibles
                  </span>
                </div>
                <div className="border rounded-lg max-h-48 overflow-y-auto bg-gray-50">
                  {isLoadingBIs ? (
                    <div className="flex items-center justify-center py-4">
                      <div className="h-5 w-5 border-2 border-green-500 border-t-transparent rounded-full animate-spin mr-2"></div>
                      <span className="text-sm text-gray-500">Chargement...</span>
                    </div>
                  ) : googleSheetBIs
                      .filter(bi => editingBI ? true : !bi.existsInApp)
                      .filter(bi => {
                        if (!biForm.clientId) return true;
                        const selectedClient = clients.find(c => c.id === biForm.clientId);
                        return bi.clientNom?.toLowerCase() === selectedClient?.nom?.toLowerCase();
                      })
                      .sort((a, b) => {
                        const numA = parseInt(a.reference.replace(/\D/g, '')) || 0;
                        const numB = parseInt(b.reference.replace(/\D/g, '')) || 0;
                        return numB - numA;
                      })
                      .length === 0 ? (
                    <div className="text-center py-4 text-gray-500 text-sm">
                      Aucun BI disponible
                    </div>
                  ) : (
                    googleSheetBIs
                      .filter(bi => editingBI ? true : !bi.existsInApp)
                      .filter(bi => {
                        if (!biForm.clientId) return true;
                        const selectedClient = clients.find(c => c.id === biForm.clientId);
                        return bi.clientNom?.toLowerCase() === selectedClient?.nom?.toLowerCase();
                      })
                      .sort((a, b) => {
                        const numA = parseInt(a.reference.replace(/\D/g, '')) || 0;
                        const numB = parseInt(b.reference.replace(/\D/g, '')) || 0;
                        return numB - numA;
                      })
                      .map((bi, index) => (
                        <div
                          key={index}
                          onClick={() => {
                            const matchingClient = clients.find(c => c.nom?.toLowerCase() === bi.clientNom?.toLowerCase());
                            setBiForm({
                              ...biForm,
                              reference: bi.reference,
                              clientId: matchingClient?.id || biForm.clientId,
                              description: editingBI ? biForm.description : (bi.description || ''),
                              dateDebut: editingBI ? biForm.dateDebut : (bi.dateOuverture ? formatDateForInput(bi.dateOuverture) : ''),
                              statut: editingBI ? biForm.statut : 'en_cours',
                              devisNumber: bi.budget || ''
                            });
                          }}
                          className={`p-3 border-b last:border-b-0 cursor-pointer transition-colors ${
                            biForm.reference === bi.reference
                              ? 'bg-green-100 border-l-4 border-l-green-500'
                              : 'hover:bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center space-x-2">
                                <span className="font-semibold text-green-700">{bi.reference}</span>
                                {bi.budget && <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">{bi.budget}</span>}
                                {!biForm.clientId && bi.clientNom && <span className="text-xs text-gray-500">• {bi.clientNom}</span>}
                              </div>
                              {bi.description && (
                                <p className="text-sm text-gray-600 mt-1 line-clamp-2">{bi.description}</p>
                              )}
                            </div>
                            {biForm.reference === bi.reference && (
                              <Check className="h-5 w-5 text-green-600 ml-2 flex-shrink-0" />
                            )}
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4">
                {/* Client pour filtrer les BI */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Client</label>
                  <select
                    value={biForm.clientId}
                    onChange={(e) => {
                      // En mode édition, on garde la référence pour permettre de la changer manuellement
                      // En mode création, on efface la référence pour forcer une nouvelle sélection
                      setBiForm({...biForm, clientId: e.target.value, reference: editingBI ? biForm.reference : ''});
                    }}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                  >
                    <option value="">Tous les clients</option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>{client.nom}</option>
                    ))}
                  </select>
                </div>

                {/* BI/TI référence - modifiable en mode édition */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {editingBI ? 'Référence (modifiable)' : 'BI sélectionné *'}
                  </label>
                  <input
                    value={biForm.reference || (editingBI ? '' : 'Cliquez sur un BI ci-dessus')}
                    readOnly={!editingBI}
                    onChange={(e) => editingBI && setBiForm({...biForm, reference: e.target.value})}
                    className={`w-full px-3 py-2 border rounded-lg ${
                      editingBI
                        ? 'bg-white focus:ring-2 focus:ring-blue-500'
                        : biForm.reference
                          ? 'bg-green-50 text-green-700 font-semibold'
                          : 'bg-gray-100 text-gray-500'
                    }`}
                  />
                </div>

                {/* Numéro de devis (non modifiable) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">N° Devis</label>
                  <input
                    value={biForm.devisNumber || googleSheetBIs.find(bi => bi.reference === biForm.reference)?.budget || ''}
                    readOnly
                    placeholder="Sélectionnez un BI"
                    className="w-full px-3 py-2 border rounded-lg bg-gray-100 text-gray-700"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Budget estimé (€)</label>
                  <input
                    type="number"
                    placeholder="Ex: 2500"
                    value={biForm.budget}
                    onChange={(e) => setBiForm({...biForm, budget: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Temps alloué (heures)</label>
                  <input
                    type="number"
                    placeholder="Ex: 16"
                    value={biForm.tempsAlloue}
                    onChange={(e) => setBiForm({...biForm, tempsAlloue: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Prix matériel (€)</label>
                  <input
                    type="number"
                    placeholder="Ex: 800"
                    value={biForm.prixMateriel}
                    onChange={(e) => setBiForm({...biForm, prixMateriel: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Statut</label>
                  <select
                    value={biForm.statut}
                    onChange={(e) => setBiForm({...biForm, statut: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                  >
                    <option value="planifie">Planifié</option>
                    <option value="en_cours">En cours</option>
                    <option value="suspendu">Suspendu</option>
                    <option value="termine">Terminé</option>
                    <option value="cloture">Clôturé</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date de début</label>
                  <input
                    type="date"
                    value={biForm.dateDebut}
                    onChange={(e) => setBiForm({...biForm, dateDebut: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date de fin prévue</label>
                  <input
                    type="date"
                    value={biForm.dateFinPrevue}
                    onChange={(e) => setBiForm({...biForm, dateFinPrevue: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                  />
                </div>
              </div>

              {/* Aperçu description au survol - affiché si un BI est sélectionné */}
              {biForm.reference && googleSheetBIs.find(bi => bi.reference === biForm.reference)?.description && (
                <div className="mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-xs text-blue-600 font-medium mb-1">Description du BI sélectionné :</p>
                  <p className="text-sm text-blue-800">{googleSheetBIs.find(bi => bi.reference === biForm.reference)?.description}</p>
                </div>
              )}

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Description du travail</label>
                <textarea
                  placeholder="Décrivez le travail à effectuer..."
                  value={biForm.description}
                  onChange={(e) => setBiForm({...biForm, description: e.target.value})}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                  rows="3"
                />
              </div>

              <div className="flex space-x-3 pt-4 border-t">
                <button
                  onClick={() => {
                    if (!biForm.reference) {
                      alert('Veuillez sélectionner un BI');
                      return;
                    }
                    setBiForm({...biForm, type: 'BI'});
                    handleSaveBI();
                    setShowBIImportModal(false);
                  }}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg flex items-center justify-center space-x-2"
                >
                  <Save className="h-4 w-4" />
                  <span>{editingBI ? 'Modifier' : 'Créer BI'}</span>
                </button>
                <button
                  onClick={() => { resetBIForm(); setShowBIImportModal(false); }}
                  className="px-6 py-2 border rounded-lg hover:bg-gray-50"
                >
                  Annuler
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Formulaire nouveau Ticket */}
        {isAddingTicket && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                    <AlertCircle className="h-5 w-5 text-orange-600" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900">Nouveau Ticket</h3>
                </div>
                <button onClick={() => setIsAddingTicket(false)} className="text-gray-400 hover:text-gray-600">
                  <X className="h-6 w-6" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Référence Ticket *</label>
                  <input
                    placeholder="Ex: TI31"
                    value={biForm.reference}
                    onChange={(e) => setBiForm({...biForm, reference: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Client *</label>
                  <select
                    value={biForm.clientId}
                    onChange={(e) => setBiForm({...biForm, clientId: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
                  >
                    <option value="">Sélectionner un client</option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>{client.nom}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description du problème *</label>
                  <textarea
                    placeholder="Décrivez le problème à résoudre..."
                    value={biForm.description}
                    onChange={(e) => setBiForm({...biForm, description: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
                    rows="4"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Temps estimé (h)</label>
                    <input
                      type="number"
                      placeholder="Ex: 2"
                      value={biForm.tempsAlloue}
                      onChange={(e) => setBiForm({...biForm, tempsAlloue: e.target.value})}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Priorité</label>
                    <select
                      value={biForm.statut}
                      onChange={(e) => setBiForm({...biForm, statut: e.target.value})}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
                    >
                      <option value="en_cours">Normal</option>
                      <option value="planifie">Basse</option>
                      <option value="suspendu">Urgent</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex space-x-3 pt-4 mt-4 border-t">
                <button
                  onClick={() => {
                    if (!biForm.reference || !biForm.clientId) {
                      alert('Référence et client requis');
                      return;
                    }
                    setBiForm({...biForm, type: 'Ticket'});
                    handleSaveBI();
                    setIsAddingTicket(false);
                  }}
                  className="flex-1 bg-orange-600 hover:bg-orange-700 text-white px-6 py-2 rounded-lg flex items-center justify-center space-x-2"
                >
                  <Save className="h-4 w-4" />
                  <span>Créer le Ticket</span>
                </button>
                <button
                  onClick={() => setIsAddingTicket(false)}
                  className="px-6 py-2 border rounded-lg hover:bg-gray-50"
                >
                  Annuler
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Conversion Ticket en BI */}
        {ticketToConvert && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                    <ArrowRightCircle className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900">Convertir en BI</h3>
                    <p className="text-sm text-gray-500">Ticket: {ticketToConvert.reference}</p>
                  </div>
                </div>
                <button onClick={() => setTicketToConvert(null)} className="text-gray-400 hover:text-gray-600">
                  <X className="h-6 w-6" />
                </button>
              </div>

              <div className="mb-4 p-3 bg-orange-50 rounded-lg">
                <p className="text-sm text-orange-800">
                  <strong>Client:</strong> {clients.find(c => c.id === ticketToConvert.clientId)?.nom || 'Non défini'}
                </p>
                <p className="text-sm text-orange-700 mt-1 truncate">
                  <strong>Description actuelle:</strong> {ticketToConvert.description}
                </p>
              </div>

              <p className="text-sm text-gray-600 mb-3">Sélectionnez le BI correspondant depuis Google Sheet :</p>

              {isLoadingBIs ? (
                <div className="flex items-center justify-center p-6">
                  <Clock className="h-6 w-6 animate-spin text-green-600 mr-2" />
                  <span>Chargement des BIs...</span>
                </div>
              ) : (
                <div className="border rounded-lg max-h-64 overflow-y-auto bg-gray-50">
                  {googleSheetBIs
                    .filter(bi => !bi.existsInApp)
                    .filter(bi => {
                      const ticketClientName = clients.find(c => c.id === ticketToConvert.clientId)?.nom?.toLowerCase();
                      return !ticketClientName || bi.clientNom?.toLowerCase() === ticketClientName;
                    })
                    .sort((a, b) => {
                      const numA = parseInt(a.reference.replace(/\D/g, '')) || 0;
                      const numB = parseInt(b.reference.replace(/\D/g, '')) || 0;
                      return numB - numA;
                    })
                    .map((bi, index) => (
                      <div
                        key={index}
                        onClick={() => {
                          if (window.confirm(`Convertir ${ticketToConvert.reference} en ${bi.reference} ?\n\nLa description sera remplacée par celle du BI importé.`)) {
                            const oldReference = ticketToConvert.reference;
                            const newReference = bi.reference;

                            // Mettre à jour le ticket -> BI
                            const updatedBis = bis.map(b =>
                              b.id === ticketToConvert.id
                                ? {
                                    ...b,
                                    reference: newReference,
                                    description: bi.description || b.description,
                                    type: 'BI',
                                    devisNumber: bi.budget || '',
                                    dateDebut: bi.dateOuverture ? formatDateForInput(bi.dateOuverture) : b.dateDebut,
                                    notes: (b.notes || '') + `\n[Converti depuis ${oldReference}]`
                                  }
                                : b
                            );
                            saveBIs(updatedBis);

                            // Mettre à jour toutes les tâches liées
                            const allTasks = JSON.parse(localStorage.getItem('seram_tasks') || '[]');
                            const updatedTasks = allTasks.map(task =>
                              task.biId === ticketToConvert.id || task.biReference === oldReference
                                ? { ...task, biReference: newReference }
                                : task
                            );
                            localStorage.setItem('seram_tasks', JSON.stringify(updatedTasks));
                            saveData('tasks', updatedTasks);

                            setTicketToConvert(null);
                            alert(`${oldReference} converti en ${newReference} !\nToutes les heures et tâches ont été mises à jour.`);
                          }
                        }}
                        className="p-3 border-b last:border-b-0 cursor-pointer hover:bg-white transition-colors"
                      >
                        <div className="flex items-center space-x-2">
                          <span className="font-semibold text-green-700">{bi.reference}</span>
                          {bi.budget && <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">{bi.budget}</span>}
                        </div>
                        {bi.description && <p className="text-sm text-gray-600 mt-1 line-clamp-2">{bi.description}</p>}
                      </div>
                    ))}
                  {googleSheetBIs.filter(bi => !bi.existsInApp).filter(bi => {
                    const ticketClientName = clients.find(c => c.id === ticketToConvert.clientId)?.nom?.toLowerCase();
                    return !ticketClientName || bi.clientNom?.toLowerCase() === ticketClientName;
                  }).length === 0 && (
                    <div className="p-6 text-center text-gray-500">
                      Aucun BI disponible pour ce client
                    </div>
                  )}
                </div>
              )}

              <div className="flex space-x-3 pt-4 mt-4 border-t">
                <button
                  onClick={() => setTicketToConvert(null)}
                  className="flex-1 px-6 py-2 border rounded-lg hover:bg-gray-50"
                >
                  Annuler
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Layout avec Sidebar style Asana */}
        <div className="flex h-[calc(100vh-200px)] bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          {/* Sidebar gauche - Liste des clients */}
          <div className={`${sidebarCollapsed ? 'w-12' : 'w-72'} bg-gray-50 border-r border-gray-200 flex flex-col transition-all duration-300`}>
            {/* Header sidebar */}
            <div className="p-4 border-b border-gray-200 flex items-center justify-between">
              {!sidebarCollapsed && (
                <div className="flex items-center space-x-2">
                  <Users className="h-5 w-5 text-green-600" />
                  <h2 className="font-semibold text-gray-900">Clients</h2>
                  <span className="bg-green-100 text-green-700 text-xs px-2 py-0.5 rounded-full">
                    {clientGroups.length}
                  </span>
                </div>
              )}
              <button
                onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                className="p-1 hover:bg-gray-200 rounded transition-colors"
                title={sidebarCollapsed ? "Agrandir" : "Réduire"}
              >
                {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              </button>
            </div>

            {/* Barre de recherche dans la sidebar */}
            {!sidebarCollapsed && (
              <div className="p-3 border-b border-gray-200">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Rechercher..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
              </div>
            )}

            {/* Liste des clients */}
            {!sidebarCollapsed && (
              <div className="flex-1 overflow-y-auto p-2">
                {clientGroups.filter(c => !searchTerm || c.name.toLowerCase().includes(searchTerm.toLowerCase())).length === 0 ? (
                  <div className="text-center py-8 text-gray-500 text-sm">
                    Aucun client trouvé
                  </div>
                ) : (
                  <div className="space-y-1">
                    {clientGroups
                      .filter(c => !searchTerm || c.name.toLowerCase().includes(searchTerm.toLowerCase()))
                      .map((client) => (
                        <button
                          key={client.id}
                          onClick={() => handleClientSelect(client.id)}
                          className={`w-full text-left p-3 rounded-lg transition-all ${
                            selectedClient === client.id
                              ? 'bg-green-100 border-l-4 border-green-500'
                              : 'hover:bg-gray-100 border-l-4 border-transparent'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex-1 min-w-0">
                              <p className={`font-medium truncate ${
                                selectedClient === client.id ? 'text-green-900' : 'text-gray-900'
                              }`}>
                                {client.name}
                              </p>
                              <div className="flex items-center space-x-2 mt-1">
                                {client.bisEnCours > 0 && (
                                  <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
                                    {client.bisEnCours} BI
                                  </span>
                                )}
                                {client.ticketsEnCours > 0 && (
                                  <span className="text-xs bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded">
                                    {client.ticketsEnCours} Ticket
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="ml-2 flex flex-col items-end">
                              <span className={`text-lg font-bold ${
                                selectedClient === client.id ? 'text-green-600' : 'text-gray-400'
                              }`}>
                                {client.totalItems}
                              </span>
                              <span className="text-[10px] text-gray-400">total</span>
                            </div>
                          </div>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            )}

            {/* Stats rapides en bas de sidebar */}
            {!sidebarCollapsed && (
              <div className="p-3 border-t border-gray-200 bg-white">
                <div className="grid grid-cols-2 gap-2 text-center text-xs">
                  <div className="bg-blue-50 rounded p-2">
                    <p className="font-bold text-blue-600">{stats.bisEnCours}</p>
                    <p className="text-blue-500">BI actifs</p>
                  </div>
                  <div className="bg-orange-50 rounded p-2">
                    <p className="font-bold text-orange-600">{stats.ticketsEnCours}</p>
                    <p className="text-orange-500">Tickets</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Panneau principal - Contenu du client sélectionné */}
          <div className="flex-1 overflow-hidden flex flex-col bg-white">
            {/* Header principal */}
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <FileText className="h-8 w-8 text-green-600" />
                  <div>
                    <h1 className="text-2xl font-bold text-gray-900">
                      {selectedClient ? clientGroups.find(c => c.id === selectedClient)?.name : 'Gestion des BI'}
                    </h1>
                    <p className="text-gray-600 text-sm">
                      {selectedClient
                        ? `${getSelectedClientData().bis.filter(b => b.statut !== 'cloture' && b.statut !== 'termine').length} BI en cours, ${getSelectedClientData().tickets.filter(b => b.statut !== 'cloture' && b.statut !== 'termine').length} tickets`
                        : 'Sélectionnez un client pour voir ses BI et tickets'}
                    </p>
                  </div>
                </div>

                {/* Mini stats */}
                <div className="flex items-center space-x-4">
                  <div className="text-right">
                    <p className="text-xs text-gray-500">Budget total</p>
                    <p className="font-semibold text-green-600">{stats.budgetTotal.toLocaleString()}€</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-500">Clôturés</p>
                    <p className="font-semibold text-purple-600">{stats.clotures}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Contenu scrollable */}
            <div className="flex-1 overflow-y-auto p-6">
              {!selectedClient ? (
                /* Vue globale quand aucun client n'est sélectionné */
                <div className="space-y-6">
                  {/* Statistiques globales */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl p-4 text-white">
                      <p className="text-green-100 text-sm">BI & Tickets Actifs</p>
                      <p className="text-3xl font-bold">{stats.bisEnCours + stats.ticketsEnCours}</p>
                    </div>
                    <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-4 text-white">
                      <p className="text-blue-100 text-sm">Bons d'Intervention</p>
                      <p className="text-3xl font-bold">{stats.bisEnCours}</p>
                    </div>
                    <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl p-4 text-white">
                      <p className="text-orange-100 text-sm">Tickets</p>
                      <p className="text-3xl font-bold">{stats.ticketsEnCours}</p>
                    </div>
                    <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl p-4 text-white">
                      <p className="text-purple-100 text-sm">Clôturés</p>
                      <p className="text-3xl font-bold">{stats.clotures}</p>
                    </div>
                  </div>

                  {/* Message d'instruction */}
                  <div className="bg-gray-50 rounded-xl p-8 text-center">
                    <Users className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-600 mb-2">Sélectionnez un client</h3>
                    <p className="text-gray-500">Cliquez sur un client dans la liste à gauche pour voir ses BI et tickets</p>
                  </div>

                  {/* Aperçu rapide des derniers BI */}
                  <div>
                    <h3 className="text-lg font-semibold text-gray-800 mb-4">Derniers BI/Tickets ajoutés</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {bis
                        .filter(b => b.statut !== 'cloture' && b.statut !== 'termine')
                        .slice(0, 4)
                        .map((bi) => (
                          <div key={bi.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow cursor-pointer" onClick={() => handleClientSelect(bi.clientId)}>
                            <div className="flex justify-between items-start mb-2">
                              <div>
                                <h4 className="font-semibold">{bi.reference}</h4>
                                <p className="text-sm text-gray-600">{bi.clientNom}</p>
                              </div>
                              <span className={`px-2 py-1 rounded text-xs ${bi.type === 'BI' ? 'bg-blue-100 text-blue-800' : 'bg-orange-100 text-orange-800'}`}>{bi.type}</span>
                            </div>
                            <div className="flex items-center">
                              <div className="flex-1 bg-gray-200 rounded-full h-2 mr-3">
                                <div className="h-2 rounded-full bg-green-500" style={{ width: `${bi.pourcentageAvancement || 0}%` }}></div>
                              </div>
                              <span className="text-sm text-gray-600">{bi.pourcentageAvancement || 0}%</span>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              ) : (
                /* Vue détaillée du client sélectionné */
                <div className="space-y-4">
                  {/* Section BI */}
                  <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                    <button
                      onClick={() => toggleSection('bi')}
                      className="w-full p-4 flex items-center justify-between bg-blue-50 hover:bg-blue-100 transition-colors"
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
                          <FileText className="h-4 w-4 text-white" />
                        </div>
                        <div className="text-left">
                          <h3 className="font-semibold text-blue-900">Bons d'Intervention</h3>
                          <p className="text-sm text-blue-600">
                            {getSelectedClientData().bis.filter(b => b.statut !== 'cloture' && b.statut !== 'termine').length} en cours
                          </p>
                        </div>
                      </div>
                      <ChevronDown className={`h-5 w-5 text-blue-500 transition-transform ${expandedSections.bi ? 'rotate-180' : ''}`} />
                    </button>

                    {expandedSections.bi && (
                      <div className="divide-y divide-gray-100">
                        {getSelectedClientData().bis.length === 0 ? (
                          <div className="p-6 text-center text-gray-500">
                            Aucun BI pour ce client
                          </div>
                        ) : (
                          [...getSelectedClientData().bis]
                            .sort((a, b) => {
                              // Trier : non-clôturés d'abord en ordre croissant, puis clôturés
                              const aIsClosed = a.statut === 'cloture' || a.statut === 'termine';
                              const bIsClosed = b.statut === 'cloture' || b.statut === 'termine';
                              if (aIsClosed !== bIsClosed) return aIsClosed ? 1 : -1;
                              const numA = parseInt(a.reference?.replace(/\D/g, '')) || 0;
                              const numB = parseInt(b.reference?.replace(/\D/g, '')) || 0;
                              return numA - numB; // Ordre croissant
                            })
                            .map(bi => {
                            const isClosed = bi.statut === 'cloture' || bi.statut === 'termine';
                            return (
                              <div
                                key={bi.id}
                                className={`p-4 hover:bg-gray-50 transition-colors ${isClosed ? 'opacity-60' : ''}`}
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center space-x-3">
                                    <div className={`w-1 h-10 rounded-full ${isClosed ? 'bg-purple-500' : 'bg-blue-500'}`} />
                                    <p className="font-medium text-gray-900 w-24 flex-shrink-0">{bi.reference}</p>
                                    <p className="text-sm text-gray-500 truncate flex-1 max-w-md">{bi.description}</p>
                                  </div>
                                  <div className="flex items-center space-x-3">
                                    <div className="text-right">
                                      <span className={`px-2 py-1 rounded-full text-xs ${getStatusBadgeColor(bi.statut)}`}>
                                        {getStatusLabel(bi.statut)}
                                      </span>
                                    </div>
                                    <div className="flex items-center">
                                      <div className="w-20 bg-gray-200 rounded-full h-2 mr-2">
                                        <div className="h-2 rounded-full bg-blue-500" style={{ width: `${bi.pourcentageAvancement || 0}%` }}></div>
                                      </div>
                                      <span className="text-sm text-gray-600 w-10">{bi.pourcentageAvancement || 0}%</span>
                                    </div>
                                    {bi.budget && <span className="text-sm text-green-600 font-medium">{parseFloat(bi.budget).toLocaleString()}€</span>}
                                    {isManager && (
                                      <div className="flex space-x-1">
                                        {isManager && (
                                          <button onClick={() => handleEditBI(bi)} className="text-blue-600 hover:text-blue-800 p-1 hover:bg-blue-50 rounded" title="Modifier">
                                            <Edit className="h-4 w-4" />
                                          </button>
                                        )}
                                        {isManager && !isClosed && (
                                          <button
                                            onClick={() => {
                                              if (window.confirm(`Clôturer le BI ${bi.reference} ?`)) {
                                                const updatedBis = bis.map(b =>
                                                  b.id === bi.id ? { ...b, statut: 'cloture' } : b
                                                );
                                                saveBIs(updatedBis);
                                              }
                                            }}
                                            className="text-purple-600 hover:text-purple-800 p-1 hover:bg-purple-50 rounded"
                                            title="Clôturer"
                                          >
                                            <CheckCircle className="h-4 w-4" />
                                          </button>
                                        )}
                                        {isManager && isClosed && (
                                          <button
                                            onClick={() => {
                                              if (window.confirm(`Réouvrir le BI ${bi.reference} ?`)) {
                                                const updatedBis = bis.map(b =>
                                                  b.id === bi.id ? { ...b, statut: 'en_cours' } : b
                                                );
                                                saveBIs(updatedBis);
                                              }
                                            }}
                                            className="text-green-600 hover:text-green-800 p-1 hover:bg-green-50 rounded"
                                            title="Réouvrir"
                                          >
                                            <ArrowRightCircle className="h-4 w-4" />
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>

                  {/* Section Tickets */}
                  <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                    <button
                      onClick={() => toggleSection('ticket')}
                      className="w-full p-4 flex items-center justify-between bg-orange-50 hover:bg-orange-100 transition-colors"
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
                          <AlertCircle className="h-4 w-4 text-white" />
                        </div>
                        <div className="text-left">
                          <h3 className="font-semibold text-orange-900">Tickets</h3>
                          <p className="text-sm text-orange-600">
                            {getSelectedClientData().tickets.filter(b => b.statut !== 'cloture' && b.statut !== 'termine').length} en cours
                          </p>
                        </div>
                      </div>
                      <ChevronDown className={`h-5 w-5 text-orange-500 transition-transform ${expandedSections.ticket ? 'rotate-180' : ''}`} />
                    </button>

                    {expandedSections.ticket && (
                      <div className="divide-y divide-gray-100">
                        {getSelectedClientData().tickets.length === 0 ? (
                          <div className="p-6 text-center text-gray-500">
                            Aucun ticket pour ce client
                          </div>
                        ) : (
                          [...getSelectedClientData().tickets]
                            .sort((a, b) => {
                              // Trier : non-clôturés d'abord en ordre croissant, puis clôturés
                              const aIsClosed = a.statut === 'cloture' || a.statut === 'termine';
                              const bIsClosed = b.statut === 'cloture' || b.statut === 'termine';
                              if (aIsClosed !== bIsClosed) return aIsClosed ? 1 : -1;
                              const numA = parseInt(a.reference?.replace(/\D/g, '')) || 0;
                              const numB = parseInt(b.reference?.replace(/\D/g, '')) || 0;
                              return numA - numB; // Ordre croissant
                            })
                            .map(bi => {
                            const isClosed = bi.statut === 'cloture' || bi.statut === 'termine';
                            return (
                              <div
                                key={bi.id}
                                className={`p-4 hover:bg-gray-50 transition-colors ${isClosed ? 'opacity-60' : ''}`}
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center space-x-3">
                                    <div className={`w-1 h-10 rounded-full ${isClosed ? 'bg-purple-500' : 'bg-orange-500'}`} />
                                    <p className="font-medium text-gray-900 w-24 flex-shrink-0">{bi.reference}</p>
                                    <p className="text-sm text-gray-500 truncate flex-1 max-w-md">{bi.description}</p>
                                  </div>
                                  <div className="flex items-center space-x-3">
                                    <div className="text-right">
                                      <span className={`px-2 py-1 rounded-full text-xs ${getStatusBadgeColor(bi.statut)}`}>
                                        {getStatusLabel(bi.statut)}
                                      </span>
                                    </div>
                                    <div className="flex items-center">
                                      <div className="w-20 bg-gray-200 rounded-full h-2 mr-2">
                                        <div className="h-2 rounded-full bg-orange-500" style={{ width: `${bi.pourcentageAvancement || 0}%` }}></div>
                                      </div>
                                      <span className="text-sm text-gray-600 w-10">{bi.pourcentageAvancement || 0}%</span>
                                    </div>
                                    {isManager && !isClosed && (
                                      <div className="flex space-x-1">
                                        <button
                                          onClick={() => {
                                            setTicketToConvert(bi);
                                            fetchBIsFromGoogleSheet();
                                          }}
                                          className="text-green-600 hover:text-green-800 p-1 hover:bg-green-50 rounded"
                                          title="Convertir en BI"
                                        >
                                          <ArrowRightCircle className="h-4 w-4" />
                                        </button>
                                        <button
                                          onClick={() => {
                                            if (window.confirm(`Clôturer le ticket ${bi.reference} comme perdu ?`)) {
                                              const updatedBis = bis.map(b =>
                                                b.id === bi.id ? { ...b, statut: 'cloture', notes: (b.notes || '') + '\n[PERDU]' } : b
                                              );
                                              saveBIs(updatedBis);
                                            }
                                          }}
                                          className="text-red-600 hover:text-red-800 p-1 hover:bg-red-50 rounded"
                                          title="Clôturer (Perdu)"
                                        >
                                          <X className="h-4 w-4" />
                                        </button>
                                        <button onClick={() => handleEditBI(bi)} className="text-blue-600 hover:text-blue-800 p-1 hover:bg-blue-50 rounded" title="Modifier">
                                          <Edit className="h-4 w-4" />
                                        </button>
                                      </div>
                                    )}
                                    {isManager && isClosed && (
                                      <button onClick={() => saveBIs(bis.filter(b => b.id !== bi.id))} className="text-red-600 hover:text-red-800 p-1 hover:bg-red-50 rounded" title="Supprimer">
                                        <X className="h-4 w-4" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>

                  {/* Infos client */}
                  {(() => {
                    const clientInfo = clients.find(c => c.id === selectedClient);
                    if (!clientInfo) return null;
                    return (
                      <div className="bg-gray-50 rounded-xl p-4 mt-4">
                        <h4 className="font-semibold text-gray-800 mb-3">Informations client</h4>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          {clientInfo.email && (
                            <div className="flex items-center text-gray-600">
                              <Mail className="h-4 w-4 mr-2" />
                              {clientInfo.email}
                            </div>
                          )}
                          {clientInfo.telephone && (
                            <div className="flex items-center text-gray-600">
                              <Phone className="h-4 w-4 mr-2" />
                              {clientInfo.telephone}
                            </div>
                          )}
                          {clientInfo.adresse && (
                            <div className="flex items-center text-gray-600 col-span-2">
                              <MapPin className="h-4 w-4 mr-2" />
                              {clientInfo.adresse}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Module de planification amélioré avec logique évolutive
   const PlanningModule = () => {
  // États existants
  const [tasks, setTasks] = useState([]);
  const [bis, setBis] = useState([]);
  // Toujours ouvrir sur la semaine actuelle à l'ouverture de la page
  const [selectedWeek, setSelectedWeek] = useState(() => new Date());

  // Changer la semaine sélectionnée
  const handlePlanningWeekChange = (newWeek) => {
    setSelectedWeek(newWeek);
  };

  const [isAddingTask, setIsAddingTask] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [selectedBI, setSelectedBI] = useState(null);
  const [provisionalTasks, setProvisionalTasks] = useState([]);
  const [showGanttPreview, setShowGanttPreview] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [taskForm, setTaskForm] = useState({
    id: '', employeeId: '', biId: '', biReference: '', client: '', description: '',
    date: '', startTime: '08:00', endTime: '17:00', breakTime: 120, priority: 'normale', status: 'planifie'
  });

  // États pour le drag and drop
  const [draggedTask, setDraggedTask] = useState(null);
  const [dropTarget, setDropTarget] = useState(null); // { day: Date, employeeId: string }
  const [dropAction, setDropAction] = useState(null); // 'copy' ou 'move'

  // ÉTATS pour les permissions
  const [currentUser, setCurrentUser] = useState(null);
  const [employees, setEmployees] = useState([]); // ← AJOUTER
  const [userPermissions, setUserPermissions] = useState({
    canView: true,
    canEdit: false,
    canDelete: false,
    canCreate: false,
    managedEmployees: [] // ← AJOUTER
  });

  // Effet pour charger l'utilisateur et déterminer les permissions
  useEffect(() => {
    // Récupérer l'utilisateur connecté
    const user = JSON.parse(localStorage.getItem('seram_user') || '{}');
    setCurrentUser(user);

    console.log('👤 Planning - User chargé:', user);

    // Charger les données en temps réel (SANS saveData dans les callbacks pour éviter boucles)
    loadData('employees', (empData) => {
      if (empData) {
        const employeesArray = Array.isArray(empData) ? empData : Object.values(empData);
        setEmployees(employeesArray);
        const permissions = getUserPermissions(user, employeesArray);
        setUserPermissions(permissions);
      }
    });

    loadData('tasks', (tasksData) => {
      if (tasksData) {
        const tasksArray = Array.isArray(tasksData) ? tasksData : Object.values(tasksData);
        setTasks(tasksArray);
      }
    });

    loadData('bis', (bisData) => {
      if (bisData) {
        const bisArray = Array.isArray(bisData) ? bisData : Object.values(bisData);
        setBis(bisArray);
      }
    });
  }, []);

  // FONCTION MODIFIÉE : Déterminer les permissions selon l'utilisateur
  const getUserPermissions = (user, employeesArray) => {
    if (!user || !user.role) {
      console.log('⚠️ Pas d\'utilisateur ou de rôle');
      return {
        canView: true,
        canEdit: false,
        canDelete: false,
        canCreate: false,
        managedEmployees: []
      };
    }

    const role = user.role.toLowerCase();
    console.log('🔍 Analyse du rôle:', role);

    // ADMIN : Tous les droits sur tous les employés
    if (['admin', 'administrateur', 'direction', 'gerant'].includes(role)) {
      console.log('✅ Admin détecté - Accès total');
      return {
        canView: true,
        canEdit: true,
        canDelete: true,
        canCreate: true,
        managedEmployees: employeesArray.map(emp => emp.id) // Tous les employés
      };
    }

    // MANAGER : Peut modifier seulement ses employés
    if (['manager', 'responsable', 'chef', 'superviseur'].includes(role)) {
      // Trouver les employés gérés par ce manager
      const managedEmployees = employeesArray
        .filter(emp => emp.managedBy === user.employeeId)
        .map(emp => emp.id);
      
      console.log('👔 Manager détecté');
      console.log('   Gère les employés:', managedEmployees);
      
      return {
        canView: true,
        canEdit: true, // Peut éditer mais sera vérifié par employé
        canDelete: true, // Peut supprimer mais sera vérifié par employé
        canCreate: true,
        managedEmployees: managedEmployees
      };
    }

    // EMPLOYEE : Lecture seule de son propre planning
    console.log('👤 Employé standard - Lecture seule');
    return {
      canView: true,
      canEdit: false,
      canDelete: false,
      canCreate: false,
      managedEmployees: user.employeeId ? [user.employeeId] : []
    };
  };

  // NOUVELLE FONCTION : Vérifier si l'utilisateur peut éditer une tâche spécifique
  const canEditTask = (task) => {
    if (!currentUser) return false;
    
    const role = currentUser.role?.toLowerCase();
    
    // Admin peut tout modifier
    if (['admin', 'administrateur', 'direction', 'gerant'].includes(role)) {
      return true;
    }
    
    // Manager peut modifier seulement les tâches de ses employés
    if (['manager', 'responsable', 'chef', 'superviseur'].includes(role)) {
      const canEdit = userPermissions.managedEmployees.includes(task.employeeId);
      console.log(`🔍 Vérification édition tâche pour employé ${task.employeeId}:`, canEdit);
      return canEdit;
    }
    
    // Employé ne peut rien modifier
    return false;
  };

  // NOUVELLE FONCTION : Vérifier si l'utilisateur peut supprimer une tâche spécifique
  const canDeleteTask = (task) => {
    if (!currentUser) return false;
    
    const role = currentUser.role?.toLowerCase();
    
    // Admin peut tout supprimer
    if (['admin', 'administrateur', 'direction', 'gerant'].includes(role)) {
      return true;
    }
    
    // Manager peut supprimer seulement les tâches de ses employés
    if (['manager', 'responsable', 'chef', 'superviseur'].includes(role)) {
      return userPermissions.managedEmployees.includes(task.employeeId);
    }
    
    // Employé ne peut rien supprimer
    return false;
  };

  // MODIFIER handleEditTask
  const handleEditTask = (task) => {
    if (!canEditTask(task)) {
      alert('❌ Vous n\'avez pas les droits pour modifier cette tâche.');
      console.log('⛔ Tentative d\'édition refusée pour:', task);
      return;
    }
    
    console.log('✏️ Édition de la tâche autorisée:', task);
    setEditingTask(task);
    setTaskForm({
      ...task,
      startTime: task.startTime || '08:00',
      endTime: task.endTime || '17:00',
      breakTime: task.breakTime || 120
    });
    setIsAddingTask(true);
  };

  // MODIFIER handleDeleteTask
  const handleDeleteTask = (taskId) => {
    const task = tasks.find(t => t.id === taskId);
    
    if (!task) {
      alert('Tâche introuvable');
      return;
    }
    
    if (!canDeleteTask(task)) {
      alert('❌ Vous n\'avez pas les droits pour supprimer cette tâche.');
      console.log('⛔ Tentative de suppression refusée pour:', task);
      return;
    }
    
    if (window.confirm('Êtes-vous sûr de vouloir supprimer cette tâche ?')) {
      console.log('🗑️ Suppression de la tâche:', task);
      const updatedTasks = tasks.filter(t => t.id !== taskId);
      saveTasks(updatedTasks);
    }
  };

  const saveTasks = (updatedTasks) => {
    setTasks(updatedTasks);
    saveData('tasks', updatedTasks);
    localStorage.setItem('seram_tasks', JSON.stringify(updatedTasks));
  };

  const isEmployeeAvailable = (employeeId, date) => {
    const employee = employees.find(emp => emp.id === employeeId);
    if (!employee || employee.statut !== 'Alternant') return true;
    
    const weekNumber = getWeekNumber(date);
    
    if (employee.semainesPresence) {
      const weeks = parseWeekRanges(employee.semainesPresence);
      return weeks.includes(weekNumber);
    }
    
    return true;
  };


  // Calculer l'avancement théorique basé sur les dates
  const calculateTheoreticalProgress = (project) => {
    if (!project.dateDebut || !project.dateFinPrevue) return 0;
    
    const startDate = new Date(project.dateDebut);
    const endDate = new Date(project.dateFinPrevue);
    const today = new Date();
    
    if (today <= startDate) return 0;
    if (today >= endDate) return 100;
    
    const totalDuration = endDate - startDate;
    const elapsedDuration = today - startDate;
    
    return Math.min(100, Math.max(0, Math.round((elapsedDuration / totalDuration) * 100)));
  };

  // Calculer l'avancement réel basé sur les tâches terminées
  const calculateRealProgress = (biId) => {
    let progress = 0;
    
    loadData(`subtasks/proj-${biId}`, (data) => {
      if (data) {
        const ganttTasks = Array.isArray(data) ? data : Object.values(data);
        const completedTasks = ganttTasks.filter(task => task.statut === 'termine').length;
        progress = ganttTasks.length > 0 ? Math.round((completedTasks / ganttTasks.length) * 100) : 0;
      }
    });
    
    return progress;
  };

  // Marquer une tâche Gantt comme terminée et faire évoluer le planning
  const completeGanttTask = (taskId) => {
    if (!userPermissions.canEdit) {
      alert("Vous n'avez pas les permissions pour terminer cette tâche");
      return;
    }

    const task = tasks.find(t => t.id === taskId);
    if (!task || !task.isGanttTask) return;

    // Vérifier si déjà terminée pour éviter les doubles clics
    if (task.status === 'termine') {
      return;
    }

    // Mettre à jour la tâche dans le planning
    const updatedTasks = tasks.map(t =>
      t.id === taskId ? { ...t, status: 'termine', completedAt: new Date().toISOString() } : t
    );
    saveTasks(updatedTasks);

    // Mettre à jour la tâche dans le Gantt
    const savedSubTasks = localStorage.getItem(`seram_subtasks_proj-${task.biId}`);
    if (savedSubTasks) {
      const ganttTasks = JSON.parse(savedSubTasks);
      const updatedGanttTasks = ganttTasks.map(gt =>
        gt.id === task.ganttTaskId ? { ...gt, statut: 'termine', completedAt: new Date().toISOString() } : gt
      );
      localStorage.setItem(`seram_subtasks_proj-${task.biId}`, JSON.stringify(updatedGanttTasks));
    }
  };

  // Supprimer une tâche Gantt
  const deleteGanttTask = (taskId) => {
    if (!userPermissions.canDelete) {
      alert("Vous n'avez pas les permissions pour supprimer cette tâche");
      return;
    }
    
    const task = tasks.find(t => t.id === taskId);
    if (!task || !task.isGanttTask) return;
    
    // Supprimer du planning
    const updatedTasks = tasks.filter(t => t.id !== taskId);
    saveTasks(updatedTasks);
    
    // Supprimer du Gantt
    const savedSubTasks = localStorage.getItem(`seram_subtasks_proj-${task.biId}`);
    if (savedSubTasks) {
      const ganttTasks = JSON.parse(savedSubTasks);
      const updatedGanttTasks = ganttTasks.filter(gt => gt.id !== task.ganttTaskId);
      localStorage.setItem(`seram_subtasks_proj-${task.biId}`, JSON.stringify(updatedGanttTasks));
    }
  };

  const getWeekDays = (date) => {
    const startOfWeek = new Date(date);
    const day = startOfWeek.getDay();
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
    startOfWeek.setDate(diff);

    const days = [];
    // Seulement lundi à vendredi (5 jours)
    for (let i = 0; i < 5; i++) {
      const currentDay = new Date(startOfWeek);
      currentDay.setDate(startOfWeek.getDate() + i);
      days.push(currentDay);
    }
    return days;
  };

  const navigateWeek = (direction) => {
    const newDate = new Date(selectedWeek);
    newDate.setDate(newDate.getDate() + (direction * 7));
    handlePlanningWeekChange(newDate);
  };

  // MODIFICATION : Fonction pour ouvrir le formulaire (avec vérification)
  const openTaskForm = (day, employeeId = null) => {
    if (!userPermissions.canCreate) {
      alert("Vous n'avez pas les permissions pour créer des tâches");
      return;
    }
    
    setTaskForm({
      id: '', employeeId: employeeId || '', biId: '', biReference: '', client: '', description: '',
      date: day.toISOString().split('T')[0], startTime: '08:00', endTime: '17:00', 
      breakTime: 120, priority: 'normale', status: 'planifie'
    });
    setEditingTask(null);
    setIsAddingTask(true);
  };

  // MODIFICATION : Fonction pour éditer (avec vérification)
  const openEditTaskForm = (task) => {
    if (!userPermissions.canEdit) {
      // En lecture seule, afficher seulement les détails
      setSelectedTask(task);
      return;
    }
    
    if (task.isGanttTask) {
      setSelectedTask(task);
      return;
    }
    setTaskForm(task);
    setEditingTask(task);
    setIsAddingTask(true);
  };

  const handleBISelection = (biId) => {
    const selectedBI = bis.find(bi => bi.id === biId);
    if (selectedBI) {
      setTaskForm({
        ...taskForm,
        biId: biId,
        biReference: selectedBI.reference,
        client: selectedBI.clientNom || 'Client non défini'
      });
    }
  };

  const saveTask = () => {
    if (!taskForm.employeeId || !taskForm.biId) {
      alert('Employé et BI sont obligatoires');
      return;
    }

    if (editingTask) {
      const updatedTasks = tasks.map(task => 
        task.id === editingTask.id ? { ...taskForm, updatedAt: new Date().toISOString() } : task
      );
      saveTasks(updatedTasks);
    } else {
      const newTask = { ...taskForm, id: Date.now().toString(), createdAt: new Date().toISOString() };
      saveTasks([...tasks, newTask]);
    }
    
    setIsAddingTask(false);
  };

  // MODIFICATION : Fonction de suppression avec vérification
  const deleteTask = (taskId) => {
    if (!userPermissions.canDelete) {
      alert("Vous n'avez pas les permissions pour supprimer des tâches");
      return;
    }
    
    if (window.confirm('Êtes-vous sûr de vouloir supprimer cette tâche ?')) {
      const updatedTasks = tasks.filter(task => task.id !== taskId);
      saveTasks(updatedTasks);
      setIsAddingTask(false);
    }
  };

  // ==================== DRAG AND DROP ====================

  // Démarrer le drag d'une tâche
  const handleTaskDragStart = (e, task) => {
    if (!userPermissions.canEdit || task.isGanttTask) {
      e.preventDefault();
      return;
    }
    setDraggedTask(task);
    e.dataTransfer.effectAllowed = 'copyMove';
    e.dataTransfer.setData('text/plain', task.id);
  };

  // Fin du drag (reset)
  const handleTaskDragEnd = () => {
    setDraggedTask(null);
    setDropTarget(null);
    setDropAction(null);
  };

  // Survol d'une cellule avec une tâche en drag
  const handleCellDragOver = (e, day, employeeId) => {
    e.preventDefault();
    if (!draggedTask) return;

    const dayString = day.toISOString().split('T')[0];
    const isSameCell = draggedTask.date === dayString && draggedTask.employeeId === employeeId;

    if (!isSameCell) {
      setDropTarget({ day, employeeId, dayString });
    }
  };

  // Quitte une cellule
  const handleCellDragLeave = (e) => {
    // Vérifier si on quitte vraiment la cellule (pas juste un enfant)
    const relatedTarget = e.relatedTarget;
    if (!e.currentTarget.contains(relatedTarget)) {
      setDropTarget(null);
      setDropAction(null);
    }
  };

  // Sélection de l'action (copier ou déplacer)
  const handleDropActionSelect = (action) => {
    setDropAction(action);
  };

  // Exécuter le drop
  const handleTaskDrop = (e, action) => {
    e.preventDefault();
    e.stopPropagation();

    if (!draggedTask || !dropTarget) return;

    const selectedAction = action || dropAction;
    if (!selectedAction) return;

    if (selectedAction === 'copy') {
      copyTask(draggedTask, dropTarget);
    } else if (selectedAction === 'move') {
      moveTask(draggedTask, dropTarget);
    }

    // Reset
    handleTaskDragEnd();
  };

  // Copier une tâche vers une nouvelle cellule
  const copyTask = (task, target) => {
    const newTask = {
      ...task,
      id: Date.now().toString(),
      date: target.dayString,
      employeeId: target.employeeId,
      createdAt: new Date().toISOString(),
      copiedFrom: task.id
    };
    saveTasks([...tasks, newTask]);
  };

  // Déplacer une tâche vers une nouvelle cellule
  const moveTask = (task, target) => {
    const updatedTasks = tasks.map(t =>
      t.id === task.id
        ? { ...t, date: target.dayString, employeeId: target.employeeId, updatedAt: new Date().toISOString() }
        : t
    );
    saveTasks(updatedTasks);
  };

  // ==================== FIN DRAG AND DROP ====================

  const getTasksForDayAndEmployee = (day, employeeId) => {
    const dayString = day.toISOString().split('T')[0];
    return tasks.filter(task => 
      task.date === dayString && 
      task.employeeId === employeeId &&
      !task.isGanttTask
    );
  };

  const getTotalHoursForDay = (day, employeeId) => {
    const dayTasks = getTasksForDayAndEmployee(day, employeeId);
    const totalHours = dayTasks.reduce((total, task) => {
      const duration = calculateTaskDuration(task.startTime, task.endTime);
      return total + duration;
    }, 0);
    const effectiveHours = dayTasks.reduce((total, task) => {
      const effective = calculateEffectiveHours(task.startTime, task.endTime, task.breakTime || 0);
      return total + effective;
    }, 0);
    return { total: totalHours, effective: effectiveHours };
  };

  const getTaskStatusColor = (task) => {
    if (task.isGanttTask) {
      let baseColor = '';
      switch (task.priority) {
        case 'urgente': baseColor = 'bg-red-100 border-red-300 text-red-800'; break;
        case 'haute': baseColor = 'bg-orange-100 border-orange-300 text-orange-800'; break;
        default: baseColor = 'bg-blue-100 border-blue-300 text-blue-800'; break;
      }
      
      if (task.status === 'termine') {
        return 'bg-green-100 border-green-300 text-green-800';
      }
      
      return task.isDelayed ? `${baseColor} task-delayed` : baseColor;
    }
    
    switch (task.status) {
      case 'termine': return 'bg-green-100 border-green-300 text-green-800';
      case 'en_cours': return 'bg-blue-100 border-blue-300 text-blue-800';
      default: return getPriorityColor(task.priority);
    }
  };

  const weekDays = getWeekDays(selectedWeek);
  const dayNames = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'];

  return (
    <div className="space-y-6">
      <style>{`
        .task-delayed {
          background-image: repeating-linear-gradient(
            45deg,
            transparent,
            transparent 10px,
            rgba(255, 0, 0, 0.1) 10px,
            rgba(255, 0, 0, 0.1) 20px
          );
        }
        .line-clamp-2 {
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .cursor-grab { cursor: grab; }
        .cursor-grabbing { cursor: grabbing; }
      `}</style>
      
      {/* Message de permissions pour les utilisateurs en lecture seule */}
      {!userPermissions.canEdit && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center">
            <svg className="h-5 w-5 text-blue-400 mr-2" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
            <p className="text-sm text-blue-800">
              <strong>Mode consultation uniquement</strong> - Vous pouvez visualiser le planning mais pas le modifier.
              {currentUser?.username && (
                <span className="ml-2 text-xs">
                  (Connecté : {currentUser.username} - Rôle : {currentUser.role || 'employé'})
                </span>
              )}
            </p>
          </div>
        </div>
      )}
      
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <Calendar className="h-8 w-8 text-blue-600" />
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Planification</h1>
            <p className="text-gray-600">
              {userPermissions.canEdit ? 'Gestion du planning' : 'Consultation du planning'}
            </p>
          </div>
        </div>
        
        {/* Indicateur de permissions */}
        <div className="flex items-center gap-2 text-sm">
          <span className={`px-2 py-1 rounded ${userPermissions.canView ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
            👁️ Vue
          </span>
          <span className={`px-2 py-1 rounded ${userPermissions.canCreate ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
            ➕ Création
          </span>
          <span className={`px-2 py-1 rounded ${userPermissions.canEdit ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-500'}`}>
            ✏️ Édition
          </span>
          <span className={`px-2 py-1 rounded ${userPermissions.canDelete ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-500'}`}>
            🗑️ Suppression
          </span>
        </div>
      </div>

      {/* Indicateurs d'avancement (uniquement BI en cours, pas clôturés) */}
      {bis.filter(b => b.statut !== 'cloture' && b.statut !== 'termine').length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Avancement des projets</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {bis.filter(b => b.statut !== 'cloture' && b.statut !== 'termine').slice(0, 6).map((bi) => {
              const theoreticalProgress = calculateTheoreticalProgress(bi);
              const realProgress = calculateRealProgress(bi.id);
              
              return (
                <div key={bi.id} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-medium text-gray-900">{bi.reference}</h4>
                    <span className="text-sm text-gray-500">{bi.clientNom}</span>
                  </div>
                  
                  <div className="space-y-2">
                    <div>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Théorique</span>
                        <span className="font-medium">{theoreticalProgress}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-blue-500 h-2 rounded-full transition-all"
                          style={{ width: `${theoreticalProgress}%` }}
                        />
                      </div>
                    </div>
                    
                    <div>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Réel</span>
                        <span className="font-medium">{realProgress}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className={`h-2 rounded-full transition-all ${
                            realProgress >= theoreticalProgress ? 'bg-green-500' : 'bg-orange-500'
                          }`}
                          style={{ width: `${realProgress}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Navigation semaine */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
        <div className="flex items-center justify-between">
          <button 
            onClick={() => navigateWeek(-1)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          
          <div className="text-center">
            <h2 className="text-xl font-semibold text-gray-900">
              Semaine du {weekDays[0].toLocaleDateString('fr-FR', { day: '2-digit', month: 'long' })}
              {' au '}{weekDays[4].toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}
            </h2>
          </div>
          
          <button 
            onClick={() => navigateWeek(1)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Grille du planning */}
      {employees.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
          <User className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500">Aucun employé trouvé</p>
          <p className="text-sm text-gray-400">Ajoutez d'abord des employés dans le module de gestion</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="grid grid-cols-6 border-b border-gray-200">
            <div className="p-4 bg-gray-50 font-medium text-gray-700">Employés</div>
            {weekDays.map((day, index) => (
              <div key={day.toISOString()} className="p-4 bg-gray-50 text-center">
                <div className="font-medium text-gray-700">{dayNames[index]}</div>
                <div className="text-sm text-gray-500">
                  {day.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}
                </div>
              </div>
            ))}
          </div>

          {employees.map((employee) => (
            <div key={employee.id} className="grid grid-cols-6 border-b border-gray-100 hover:bg-gray-50 group">
              <div className="p-4 border-r border-gray-200">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                    <span className="text-blue-600 font-semibold text-sm">
                      {employee.prenom?.[0]}{employee.nom?.[0]}
                    </span>
                  </div>
                  <div>
                    <div className="font-medium text-gray-900">{employee.prenom} {employee.nom}</div>
                    <div className="text-sm text-gray-500">{employee.statut}</div>
                  </div>
                </div>
              </div>

              {weekDays.map((day) => {
                const dayTasks = getTasksForDayAndEmployee(day, employee.id);
                const hoursData = getTotalHoursForDay(day, employee.id);
                const isAvailable = isEmployeeAvailable(employee.id, day);
                const dayString = day.toISOString().split('T')[0];
                const isDropTarget = dropTarget && dropTarget.dayString === dayString && dropTarget.employeeId === employee.id;

                return (
                  <div
                    key={`${employee.id}-${day.toISOString()}`}
                    className={`border-r border-gray-200 min-h-[120px] relative transition-all ${
                      isDropTarget ? 'ring-2 ring-blue-500 ring-inset bg-blue-50/50' : ''
                    }`}
                    onDragOver={(e) => handleCellDragOver(e, day, employee.id)}
                    onDragLeave={handleCellDragLeave}
                    onDrop={(e) => e.preventDefault()}
                  >
                    {/* Bouton d'ajout seulement si permissions ET employé disponible (pas en formation) */}
                    {userPermissions.canCreate && isAvailable && !isDropTarget && (
                      <div className="h-8 bg-gray-25 border-b border-gray-100 flex items-center justify-end px-2">
                        <button
                          onClick={() => openTaskForm(day, employee.id)}
                          className="w-5 h-5 bg-blue-500 hover:bg-blue-600 text-white rounded flex items-center justify-center text-xs font-bold"
                          title="Ajouter une tâche manuelle"
                        >
                          +
                        </button>
                      </div>
                    )}

                    {/* Overlay de drop avec options Copier / Déplacer */}
                    {isDropTarget && draggedTask && (
                      <div className="absolute inset-0 z-20 flex">
                        {/* Option Copier */}
                        <div
                          className="flex-1 flex flex-col items-center justify-center bg-green-100/90 hover:bg-green-200 border-r-2 border-white cursor-pointer transition-colors"
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => handleTaskDrop(e, 'copy')}
                          onClick={() => handleTaskDrop(null, 'copy')}
                        >
                          <div className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center mb-2 shadow-lg">
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                          </div>
                          <span className="text-sm font-bold text-green-800">COPIER</span>
                          <span className="text-xs text-green-600 mt-1">Dupliquer ici</span>
                        </div>
                        {/* Option Déplacer */}
                        <div
                          className="flex-1 flex flex-col items-center justify-center bg-blue-100/90 hover:bg-blue-200 cursor-pointer transition-colors"
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => handleTaskDrop(e, 'move')}
                          onClick={() => handleTaskDrop(null, 'move')}
                        >
                          <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center mb-2 shadow-lg">
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                            </svg>
                          </div>
                          <span className="text-sm font-bold text-blue-800">DÉPLACER</span>
                          <span className="text-xs text-blue-600 mt-1">Changer de place</span>
                        </div>
                      </div>
                    )}

                    <div className="p-2">
                      {dayTasks.length === 0 ? (
                        // Affichage pour jour vide
                        (() => {
                          const isAlternantAtSchool = employee.statut === 'Alternant' && !isAvailable;
                          const isWorkDay = isAvailable; // Plus de weekend, tous les jours affichés sont ouvrés
                          const isFriday = day.getDay() === 5;
                          
                          const defaultHours = employee.statut === 'CDI' ? 
                            (isFriday ? 7 : 8) : 
                            7;
                          
                          const defaultEndTime = employee.statut === 'CDI' ? 
                            (isFriday ? '17:00' : '18:00') : 
                            '17:00';
                          
                          if (isAlternantAtSchool) {
                            return (
                              <div className="min-h-[80px] p-2 bg-orange-50 border border-orange-200 rounded">
                                <div className="text-xs font-medium text-orange-700">Formation</div>
                                <div className="text-xs text-orange-500 mt-1">École</div>
                                <div className="text-xs text-orange-400 mt-2">Semaine {getWeekNumber(day)}</div>
                              </div>
                            );
                          } else if (isWorkDay) {
                            return (
                              <div 
                                onClick={() => userPermissions.canCreate && openTaskForm(day, employee.id)}
                                className={`min-h-[80px] p-2 bg-blue-50 border border-blue-200 rounded ${
                                  userPermissions.canCreate ? 'cursor-pointer hover:bg-blue-100' : 'cursor-default'
                                } transition-colors`}
                              >
                                <div className="text-xs font-medium text-blue-700">Bureau</div>
                                <div className="text-xs text-blue-600 mt-1">
                                  8:00 - {defaultEndTime}
                                </div>
                                <div className="text-xs text-blue-500 mt-1">
                                  {defaultHours}h effectives
                                </div>
                                {userPermissions.canCreate && (
                                  <div className="text-[10px] text-blue-400 mt-2 italic">
                                    Cliquer pour assigner tâche
                                  </div>
                                )}
                              </div>
                            );
                          } else {
                            return (
                              <div className="h-[80px] flex items-center justify-center text-gray-400 text-xs">
                                Non disponible
                              </div>
                            );
                          }
                        })()
                      ) : (
                        // Affichage des tâches
                        <div className="space-y-1">
                          {dayTasks.map((task) => {
                            const totalDuration = calculateTaskDuration(task.startTime, task.endTime);
                            const effectiveDuration = calculateEffectiveHours(task.startTime, task.endTime, task.breakTime || 0);
                            
                            return (
                              <div
                                key={task.id}
                                className={`relative ${draggedTask?.id === task.id ? 'opacity-50' : ''}`}
                                draggable={userPermissions.canEdit && !task.isGanttTask}
                                onDragStart={(e) => handleTaskDragStart(e, task)}
                                onDragEnd={handleTaskDragEnd}
                              >
                                <div
                                  className={`text-xs p-2 rounded border ${getTaskStatusColor(task)} ${
                                    userPermissions.canEdit && !task.isGanttTask ? 'cursor-grab hover:shadow-md' :
                                    userPermissions.canEdit ? 'cursor-pointer hover:shadow-md' : 'cursor-default'
                                  } ${draggedTask?.id === task.id ? 'cursor-grabbing' : ''} transition-all`}
                                  title={!userPermissions.canEdit ? "Consultation uniquement" :
                                         task.isGanttTask ? `Tâche Gantt: ${task.ganttTaskName}` : "Glisser pour déplacer ou copier"}
                                  onClick={() => openEditTaskForm(task)}
                                >
                                  <div className="flex items-center justify-between">
                                    <div className="font-semibold">{task.biReference}</div>
                                    <div className="flex space-x-1">
                                      {task.description && task.description.trim() !== '' && (
                                        <span 
                                          className="text-gray-600 hover:text-gray-800 cursor-help" 
                                          title={`📝 ${task.description}`}
                                        >
                                          <FileText className="h-3 w-3" />
                                        </span>
                                      )}
                                      {task.isDelayed && <span className="bg-red-200 text-red-800 px-1 rounded text-[10px]">DÉCALÉ</span>}
                                      {task.priority === 'urgente' && <span className="bg-red-500 text-white px-1 rounded text-[10px]">CRITIQUE</span>}
                                    </div>
                                  </div>
                                  
                                  <div className="truncate font-medium text-gray-700" title={task.ganttTaskName || task.description}>
                                    {task.ganttTaskName || ''}
                                  </div>
                                  
                                  <div className="truncate text-gray-600" title={task.client}>{task.client}</div>
                                  
                                  <div className="flex items-center space-x-1 mt-1">
                                    <Clock className="h-3 w-3" />
                                    <span>{task.startTime}-{task.endTime}</span>
                                  </div>
                                  <div className="text-[10px] text-gray-600 mt-1">
                                    <div>Total: {totalDuration.toFixed(1)}h</div>
                                    {task.breakTime > 0 && (
                                      <div className="font-medium">Effectif: {effectiveDuration.toFixed(1)}h</div>
                                    )}
                                  </div>
                                  
                                  {task.status !== 'termine' && task.isGanttTask && userPermissions.canEdit && (
                                    <div className="mt-2">
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          completeGanttTask(task.id);
                                        }}
                                        className="bg-green-500 hover:bg-green-600 text-white px-2 py-1 rounded text-[10px] flex items-center space-x-1"
                                      >
                                        <CheckCircle className="h-3 w-3" />
                                        <span>Terminer</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {/* Modal de formulaire de tâche - seulement si permissions */}
      {isAddingTask && userPermissions.canEdit && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-gray-900">
                {editingTask ? 'Modifier la tâche' : 'Nouvelle tâche manuelle'}
              </h3>
              <button onClick={() => setIsAddingTask(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-6 w-6" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Employé *</label>
                <select
                  value={taskForm.employeeId}
                  onChange={(e) => setTaskForm({...taskForm, employeeId: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">Sélectionner un employé</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.prenom} {emp.nom}</option>
                  ))}
                </select>
              </div>

              <div className="relative">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  BI/Ticket *
                  <span className="text-xs text-gray-500 ml-1">(Auto-import Gantt)</span>
                </label>
                {/* Sélecteur de BI avec description */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setSelectedBI(selectedBI === 'open' ? null : 'open')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-left bg-white flex justify-between items-center"
                  >
                    <span className={taskForm.biId ? 'text-gray-900' : 'text-gray-500'}>
                      {taskForm.biId
                        ? `${taskForm.biReference} - ${taskForm.client}`
                        : 'Sélectionner un BI'}
                    </span>
                    <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${selectedBI === 'open' ? 'rotate-180' : ''}`} />
                  </button>

                  {/* Liste déroulante avec descriptions */}
                  {selectedBI === 'open' && (
                    <div className="absolute z-30 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-64 overflow-y-auto">
                      {bis.filter(b => b.statut !== 'cloture' && b.statut !== 'termine').length === 0 ? (
                        <div className="p-3 text-gray-500 text-sm">Aucun BI disponible</div>
                      ) : (
                        bis.filter(b => b.statut !== 'cloture' && b.statut !== 'termine').map((bi) => {
                          const realProgress = calculateRealProgress(bi.id);
                          const isSelected = taskForm.biId === bi.id;
                          return (
                            <div
                              key={bi.id}
                              onClick={() => {
                                handleBISelection(bi.id);
                                setSelectedBI(null);
                              }}
                              className={`p-3 cursor-pointer border-b border-gray-100 last:border-b-0 hover:bg-blue-50 transition-colors ${
                                isSelected ? 'bg-blue-100' : ''
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-medium text-gray-900">{bi.reference}</span>
                                <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                                  {realProgress}%
                                </span>
                              </div>
                              <div className="text-sm text-gray-600 mt-0.5">{bi.clientNom}</div>
                              {bi.description && (
                                <div className="text-xs text-gray-500 mt-1 line-clamp-2" title={bi.description}>
                                  {bi.description}
                                </div>
                              )}
                              {bi.titre && bi.titre !== bi.reference && (
                                <div className="text-xs text-blue-600 mt-1 font-medium">
                                  {bi.titre}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Heure de début</label>
                <input
                  type="time"
                  value={taskForm.startTime}
                  onChange={(e) => setTaskForm({...taskForm, startTime: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Heure de fin</label>
                <input
                  type="time"
                  value={taskForm.endTime}
                  onChange={(e) => setTaskForm({...taskForm, endTime: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Temps de pose (min)</label>
                <input
                  type="number"
                  min="0"
                  step="15"
                  value={taskForm.breakTime}
                  onChange={(e) => setTaskForm({...taskForm, breakTime: parseInt(e.target.value) || 0})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="120"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Priorité</label>
                <select
                  value={taskForm.priority}
                  onChange={(e) => setTaskForm({...taskForm, priority: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="basse">Basse</option>
                  <option value="normale">Normale</option>
                  <option value="haute">Haute</option>
                  <option value="urgente">Urgente (Chemin critique)</option>
                </select>
              </div>
            </div>

            <div className="col-span-2 mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description / Notes (optionnel)
              </label>
              <textarea
                value={taskForm.description || ''}
                onChange={(e) => setTaskForm({...taskForm, description: e.target.value})}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                rows="3"
                placeholder="Ajouter des notes ou détails sur cette tâche..."
              />
            </div>

            <div className="flex space-x-3 mt-6">
              <button
                onClick={saveTask}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center justify-center space-x-2 transition-colors"
              >
                <Save className="h-4 w-4" />
                <span>{editingTask ? 'Modifier la tâche' : 'Planifier la tâche'}</span>
              </button>
              
              {editingTask && userPermissions.canDelete && (
                <button
                  onClick={() => deleteTask(editingTask.id)}
                  className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
                >
                  <X className="h-4 w-4" />
                  <span>Supprimer</span>
                </button>
              )}
              
              <button
                onClick={() => setIsAddingTask(false)}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de consultation pour les utilisateurs en lecture seule */}
      {selectedTask && !userPermissions.canEdit && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Détails de la tâche</h3>
              <button onClick={() => setSelectedTask(null)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium text-gray-500">BI/Référence</label>
                <p className="font-semibold">{selectedTask.biReference}</p>
              </div>
              
              <div>
                <label className="text-sm font-medium text-gray-500">Client</label>
                <p>{selectedTask.client}</p>
              </div>
              
              <div>
                <label className="text-sm font-medium text-gray-500">Date</label>
                <p>{new Date(selectedTask.date).toLocaleDateString('fr-FR')}</p>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-500">Horaires</label>
                  <p>{selectedTask.startTime} - {selectedTask.endTime}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Pause</label>
                  <p>{selectedTask.breakTime} min</p>
                </div>
              </div>
              
              {selectedTask.description && (
                <div>
                  <label className="text-sm font-medium text-gray-500">Description</label>
                  <p className="text-gray-700">{selectedTask.description}</p>
                </div>
              )}
              
              <div>
                <label className="text-sm font-medium text-gray-500">Priorité</label>
                <p className={selectedTask.priority === 'urgente' ? 'text-red-600 font-medium' : ''}>
                  {selectedTask.priority}
                </p>
              </div>
              
              <div>
                <label className="text-sm font-medium text-gray-500">Statut</label>
                <p className={selectedTask.status === 'termine' ? 'text-green-600' : 'text-blue-600'}>
                  {selectedTask.status === 'termine' ? 'Terminé' : 'Planifié'}
                </p>
              </div>
            </div>
            
            <div className="mt-6">
              <button
                onClick={() => setSelectedTask(null)}
                className="w-full bg-gray-100 hover:bg-gray-200 text-gray-800 py-2 rounded-lg transition-colors"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal détail tâche Gantt (pour utilisateurs avec droits) */}
      {selectedTask && userPermissions.canEdit && selectedTask.isGanttTask && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Tâche Gantt</h3>
              <button onClick={() => setSelectedTask(null)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium text-gray-500">Nom de la tâche</label>
                <p className="font-semibold">{selectedTask.ganttTaskName}</p>
              </div>
              
              <div>
                <label className="text-sm font-medium text-gray-500">BI</label>
                <p>{selectedTask.biReference}</p>
              </div>
              
              <div>
                <label className="text-sm font-medium text-gray-500">Client</label>
                <p>{selectedTask.client}</p>
              </div>
              
              <div>
                <label className="text-sm font-medium text-gray-500">Employé</label>
                <p>{employees.find(emp => emp.id === selectedTask.employeeId)?.prenom} {employees.find(emp => emp.id === selectedTask.employeeId)?.nom}</p>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-500">Date planifiée</label>
                  <p>{new Date(selectedTask.date).toLocaleDateString('fr-FR')}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Horaires</label>
                  <p>{selectedTask.startTime} - {selectedTask.endTime}</p>
                </div>
              </div>

              {selectedTask.isDelayed && (
                <div className="bg-red-50 border border-red-200 rounded p-3">
                  <p className="text-sm text-red-700">
                    <strong>Tâche décalée</strong><br/>
                    Date originale : {new Date(selectedTask.originalDate).toLocaleDateString('fr-FR')}
                  </p>
                </div>
              )}

              <div>
                <label className="text-sm font-medium text-gray-500">Priorité</label>
                <p className={selectedTask.priority === 'urgente' ? 'text-red-600 font-medium' : ''}>
                  {selectedTask.priority}
                  {selectedTask.priority === 'urgente' && ' (Chemin critique)'}
                </p>
              </div>
            </div>
            
            <div className="mt-6 flex space-x-3">
              {selectedTask.status !== 'termine' && userPermissions.canEdit && (
                <button
                  onClick={() => {
                    completeGanttTask(selectedTask.id);
                    setSelectedTask(null);
                  }}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2"
                >
                  <CheckCircle className="h-4 w-4" />
                  <span>Terminer</span>
                </button>
              )}
              
              {userPermissions.canDelete && (
                <button
                  onClick={() => {
                    deleteGanttTask(selectedTask.id);
                    setSelectedTask(null);
                  }}
                  className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2"
                >
                  <X className="h-4 w-4" />
                  <span>Supprimer</span>
                </button>
              )}
              
              <button
                onClick={() => setSelectedTask(null)}
                className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-800 py-2 rounded-lg transition-colors"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const InteractiveGanttChart = ({ projectTasks, project, setProjectTasks }) => {
  const [viewMode, setViewMode] = useState('week');
  const [selectedTask, setSelectedTask] = useState(null);
  const [isCreatingTask, setIsCreatingTask] = useState(false);
  const [projectSubTasks, setProjectSubTasks] = useState([]);
  const [weekOffset, setWeekOffset] = useState(0);
  // États pour la navigation fluide par drag sur le Gantt
  const [isDraggingTimeline, setIsDraggingTimeline] = useState(false);
  const [dragStartX, setDragStartX] = useState(0);
  const [dragStartOffset, setDragStartOffset] = useState(0);
  const [smoothOffset, setSmoothOffset] = useState(0); // Offset en pixels pour animation fluide
  const [zoomLevel, setZoomLevel] = useState(1); // Niveau de zoom (0.5 à 2)
  const [showAssignPopup, setShowAssignPopup] = useState(null);
  const [allProjectsCapacity, setAllProjectsCapacity] = useState({});
  const [draggedTask, setDraggedTask] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const [dragOverTask, setDragOverTask] = useState(null); // Si utilisé quelque part
  const [isUpdating, setIsUpdating] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
const [csvContent, setCsvContent] = useState('');
const [parsedTasks, setParsedTasks] = useState([]);
const [importStatus, setImportStatus] = useState('');
// États pour gérer la division de tâches
const [assignmentMode, setAssignmentMode] = useState('single'); // 'single' ou 'split'
const [assignedParts, setAssignedParts] = useState([]);
const [remainingHours, setRemainingHours] = useState(0);

// États pour le redimensionnement des tâches
const [resizingTask, setResizingTask] = useState(null);
const [resizeEdge, setResizeEdge] = useState(null); // 'start' ou 'end'

// État pour créer un jalon
const [isCreatingMilestone, setIsCreatingMilestone] = useState(false);

// === HISTORIQUE POUR CTRL+Z (UNDO) ===
const [tasksHistory, setTasksHistory] = useState([]); // Pile d'historique
const [redoHistory, setRedoHistory] = useState([]); // Pile pour Ctrl+Y (redo)
const MAX_HISTORY = 30; // Limite de l'historique

// Ref pour détecter si un vrai drag a eu lieu (évite d'ouvrir les détails après un glissement)
const hasDraggedRef = React.useRef(false);
const isDraggingRef = React.useRef(false); // Ref pour détecter drag immédiatement (pas de délai React state)
const dragStartXRef = React.useRef(0);
  
  
  const [newTaskForm, setNewTaskForm] = useState({
    nom: '', 
    dateDebut: '', 
    dateFin: '', 
    description: '', 
    priority: 'normale',
    heuresEstimees: 8,
    employeeId: ''
  });

  // Parser le CSV de GanttProject
const parseGanttCSV = (csvText) => {
  try {
    const lines = csvText.split('\n').filter(line => line.trim());
    const taskStartIndex = lines.findIndex(line => 
      line.includes('ID,Nom,Date de') || line.includes('ID,Nom,Date de dÃ©but')
    );
    
    if (taskStartIndex === -1) {
      throw new Error('Format CSV non reconnu');
    }

    const tasks = [];
    for (let i = taskStartIndex + 1; i < lines.length; i++) {
      const line = lines[i];
      if (line.includes('ID,Nom,RÃ´le') || line.includes('ID,Nom,Rôle')) break;
      
      const fields = line.split(',');
      if (fields.length >= 11 && fields[0]) {
        // Nettoyer le nom en enlevant les espaces et caractères spéciaux au début
        let taskName = fields[1]
          .replace(/^[\s\-#]+/, '') // Enlever espaces, tirets, # au début
          .replace(/"/g, '') // Enlever guillemets
          .trim();
        
        // Calculer les heures de manière flexible
        const dureeJours = parseInt(fields[4]) || 1;
        let heuresEstimees;
        
        // Pour une semaine complète (5 jours), mettre 40h par défaut
        // Sera automatiquement ajusté à 35h pour alternant ou 39h pour CDI lors de l'assignation
        if (dureeJours === 5) {
          heuresEstimees = 40; // Valeur neutre qui sera ajustée
        } else if (dureeJours === 10) {
          heuresEstimees = 80; // 2 semaines
        } else if (dureeJours === 15) {
          heuresEstimees = 120; // 3 semaines
        } else {
          // Pour les autres durées, calculer normalement
          heuresEstimees = dureeJours * 8;
        }
        
        const task = {
          id: `import-${Date.now()}-${fields[0]}`,
          nom: taskName,
          dateDebut: fields[2].includes('/') ? 
            fields[2].split('/').reverse().join('-') : fields[2],
          dateFin: fields[3] ? (fields[3].includes('/') ? 
            fields[3].split('/').reverse().join('-') : fields[3]) : '',
          heuresEstimees: heuresEstimees,
          heuresFlexibles: (dureeJours % 5 === 0), // Marquer si c'est un multiple de semaine
          dureeJours: dureeJours, // Garder la durée originale en jours
          priority: 'normale',
          projectId: project.id,
          biId: project.biId,
          biReference: project.biReference,
          statut: 'planifie',
          employeeId: null,
          createdAt: new Date().toISOString()
        };
        tasks.push(task);
      }
    }
    return tasks;
  } catch (error) {
    console.error('Erreur parsing:', error);
    throw error;
  }
};

// Gérer l'upload du fichier
const handleFileUpload = (event) => {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    const content = e.target.result;
    setCsvContent(content);
    
    try {
      const tasks = parseGanttCSV(content);
      setParsedTasks(tasks);
      setImportStatus(`${tasks.length} tâches détectées`);
    } catch (error) {
      setImportStatus(`Erreur: ${error.message}`);
      setParsedTasks([]);
    }
  };
  reader.readAsText(file);
};

// Importer les tâches
// Importer les tâches
const importTasks = () => {
  if (parsedTasks.length === 0) return;
  
  // Demander confirmation pour remplacer les tâches existantes
  if (projectSubTasks.length > 0) {
    if (!window.confirm(`Attention : ${projectSubTasks.length} tâche(s) existante(s) seront supprimées.\n\nVoulez-vous remplacer toutes les tâches par celles du CSV ?`)) {
      return;
    }
  }
  
  // Remplacer complètement les tâches existantes par les nouvelles
  saveSubTasks(parsedTasks);  // Au lieu de [...projectSubTasks, ...parsedTasks]
  
  setShowImportModal(false);
  setCsvContent('');
  setParsedTasks([]);
  setImportStatus('');
  
  alert(`${parsedTasks.length} tâches importées ! Les anciennes tâches ont été supprimées.`);
};
useEffect(() => {
  // Écouter UNIQUEMENT les subtasks de CE projet (pas toutes les subtasks)
  const unsubscribe = loadData(`subtasks/proj-${project.biId}`, (data) => {
    if (data) {
      // data est directement le tableau de tâches pour ce projet
      let tasks = [];

      if (Array.isArray(data)) {
        tasks = data;
      } else if (typeof data === 'object') {
        // Si c'est un objet, convertir en tableau
        tasks = Object.values(data).filter(t => t && typeof t === 'object');
      }

      // Ajouter les valeurs par défaut et filtrer les doublons par id
      const seenIds = new Set();
      const uniqueTasks = [];

      tasks.forEach(task => {
        if (task && task.id && !seenIds.has(task.id)) {
          seenIds.add(task.id);
          uniqueTasks.push({
            ...task,
            dateDebut: task.dateDebut || new Date().toISOString().split('T')[0],
            nom: task.nom || 'Tâche sans nom',
            heuresEstimees: task.heuresEstimees || 8,
            priority: task.priority || 'normale'
          });
        }
      });

      setProjectSubTasks(uniqueTasks);
    } else {
      setProjectSubTasks([]);
    }
  });

  loadAllProjectsCapacity();

  // Nettoyer le listener quand le composant se démonte ou que biId change
  return () => {
    if (unsubscribe) unsubscribe();
  };
}, [project.biId]);

// === RACCOURCIS CLAVIER CTRL+Z / CTRL+Y ===
useEffect(() => {
  const handleKeyDown = (e) => {
    // Ignorer si on est dans un champ de saisie
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) {
      return;
    }

    // Ctrl+Z = Annuler
    if (e.ctrlKey && e.key === 'z' && !e.shiftKey) {
      e.preventDefault();
      undoTaskChange();
    }

    // Ctrl+Y ou Ctrl+Shift+Z = Rétablir
    if ((e.ctrlKey && e.key === 'y') || (e.ctrlKey && e.shiftKey && e.key === 'z')) {
      e.preventDefault();
      redoTaskChange();
    }
  };

  window.addEventListener('keydown', handleKeyDown);
  return () => window.removeEventListener('keydown', handleKeyDown);
}, [tasksHistory, redoHistory, projectSubTasks]);

// Ajouter cette fonction avant getTaskDisplay
const getEmployeeColor = (employeeId) => {
  // Définir des couleurs fixes pour chaque employé
  const colors = [
    { bg: 'bg-blue-100', text: 'text-blue-800' },
    { bg: 'bg-green-100', text: 'text-green-800' },
    { bg: 'bg-purple-100', text: 'text-purple-800' },
    { bg: 'bg-orange-100', text: 'text-orange-800' },
    { bg: 'bg-pink-100', text: 'text-pink-800' },
    { bg: 'bg-yellow-100', text: 'text-yellow-800' },
  ];
  
  // Utiliser l'index de l'employé pour choisir une couleur
  const employeeIndex = employees.findIndex(emp => emp.id === employeeId);
  if (employeeIndex === -1) {
    return { bg: 'bg-gray-100', text: 'text-gray-800' };
  }
  
  return colors[employeeIndex % colors.length];
};

// Puis votre fonction getTaskDisplay qui utilise getEmployeeColor
const getTaskDisplay = (task) => {
  if (!task.employeeId) {
    return {
      initials: '--',
      employeeName: 'Non assigné',
      bgColor: 'bg-gray-200',
      textColor: 'text-gray-600'
    };
  }
  
  const employee = employees.find(emp => emp.id === task.employeeId);
  if (!employee) {
    return {
      initials: '?',
      employeeName: 'Employé inconnu',
      bgColor: 'bg-gray-200',
      textColor: 'text-gray-600'
    };
  }
  
  const initials = `${employee.prenom?.[0] || ''}${employee.nom?.[0] || ''}`;
  const colors = getEmployeeColor(employee.id);
  
  return {
    initials,
    employeeName: `${employee.prenom} ${employee.nom}`,
    bgColor: colors.bg,
    textColor: colors.text
  };
};

// Fonctions de drag & drop
const handleDragStart = (e, task) => {
  setDraggedTask(task);
  e.dataTransfer.effectAllowed = 'move';
};

const handleDragOver = (e, task) => {
  e.preventDefault();
  if (!draggedTask || draggedTask.id === task.id) return;
  setDragOverTask(task);
};

const handleDragEnd = () => {
  setDraggedTask(null);
  setDragOverTask(null);
};

const handleDrop = (e, dropTask) => {
  e.preventDefault();
  
  if (!draggedTask || draggedTask.id === dropTask.id) return;
  
  const dragIndex = projectSubTasks.findIndex(t => t.id === draggedTask.id);
  const dropIndex = projectSubTasks.findIndex(t => t.id === dropTask.id);
  
  const newTasks = [...projectSubTasks];
  
  // Retirer la tâche de sa position actuelle
  const [removed] = newTasks.splice(dragIndex, 1);
  
  // L'insérer à la nouvelle position
  newTasks.splice(dropIndex, 0, removed);
  
  saveSubTasks(newTasks);
  handleDragEnd();
};

  // Dans la fonction loadAllProjectsCapacity, ajouter la vérification de disponibilité :

const loadAllProjectsCapacity = async () => {
  if (isUpdating) {
    // Forcer la réinitialisation après 3 secondes
    setTimeout(() => setIsUpdating(false), 3000);
    return;
  }

  setIsUpdating(true);
  // Utiliser loadDataOnce au lieu de loadData pour éviter les listeners multiples
  const allSubtasksData = await loadDataOnce('subtasks');

  if (!allSubtasksData) {
    setIsUpdating(false);
    return;
  }

  const capacityMap = {};

  // Convertir toutes les subtasks en tableau
  const allTasks = [];
  Object.keys(allSubtasksData).forEach(key => {
    const item = allSubtasksData[key];
    if (typeof item === 'object' && item.id) {
      allTasks.push(item);
    } else if (typeof item === 'object') {
      Object.values(item).forEach(subTask => {
        if (subTask && subTask.id) {
          allTasks.push(subTask);
        }
      });
    }
  });

  employees.forEach(emp => {
    const weeklyBreakdown = [];
    let totalHoursAllWeeks = 0;
    let totalCapacityAllWeeks = 0;

    for (let weekOffset = 0; weekOffset < 4; weekOffset++) {
      const weekStart = new Date();
      weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1 + (weekOffset * 7));
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      const weekNumber = getWeekNumber(weekStart);

      let isAvailable = true;
      if (emp.statut === 'Alternant' && emp.semainesPresence) {
        const availableWeeks = parseWeekRanges(emp.semainesPresence);
        isAvailable = availableWeeks.includes(weekNumber);
      }

      const weekCapacity = isAvailable ? (emp.statut === 'CDI' ? 39 : 35) : 0;
      let weekHours = 0;
      let weekTasks = [];

      if (isAvailable) {
        // Filtrer les tâches de cet employé pour cette semaine
        allTasks.filter(t =>
          t.employeeId === emp.id &&
          t.statut !== 'termine'
        ).forEach(task => {
          const taskDate = new Date(task.dateDebut || new Date());
          taskDate.setHours(0, 0, 0, 0); // Normaliser à minuit
          const weekStartNorm = new Date(weekStart);
          weekStartNorm.setHours(0, 0, 0, 0);
          const weekEndNorm = new Date(weekEnd);
          weekEndNorm.setHours(23, 59, 59, 999); // Fin du jour

          if (taskDate >= weekStartNorm && taskDate <= weekEndNorm) {
            const hours = task.heuresEstimees || 8;
            weekHours += hours;
            weekTasks.push({
              projectName: task.biReference || 'Projet',
              taskName: task.nom,
              heures: hours
            });
          }
        });
      }

      weeklyBreakdown.push({
        weekNumber,
        weekStart,
        weekEnd,
        capacity: weekCapacity,
        assigned: weekHours,
        available: Math.max(0, weekCapacity - weekHours),
        isAvailable,
        tasks: weekTasks
      });

      totalHoursAllWeeks += weekHours;
      totalCapacityAllWeeks += weekCapacity;
    }

    capacityMap[emp.id] = {
      totalAssigned: totalHoursAllWeeks,
      totalCapacity: totalCapacityAllWeeks,
      weeklyCapacity: emp.statut === 'CDI' ? 39 : 35,
      available: weeklyBreakdown.reduce((sum, w) => sum + w.available, 0),
      weeklyBreakdown: weeklyBreakdown,
      taskDetails: weeklyBreakdown.flatMap(w => w.tasks)
    };
  });

  setAllProjectsCapacity(capacityMap);
  setIsUpdating(false); // Réinitialiser le flag
};


const [isEditingTask, setIsEditingTask] = useState(false);
const [editTaskForm, setEditTaskForm] = useState({
  nom: '', 
  employeeId: '', 
  dateDebut: '', 
  dateFin: '', 
  description: '', 
  priority: 'normale',
  heuresEstimees: 8
});

// Fonctions pour la gestion des tâches
const handleUpdateTask = () => {
  const updatedTasks = projectSubTasks.map(task => 
    task.id === editTaskForm.id
      ? { ...editTaskForm, updatedAt: new Date().toISOString() }
      : task
  );

  // Utiliser saveSubTasks pour la cohérence et éviter les doublons
  saveSubTasks(updatedTasks);

  setIsEditingTask(false);
  setSelectedTask(null);
  loadAllProjectsCapacity();
};
const deleteTask = (taskId) => {
  const updatedTasks = projectSubTasks.filter(t => t.id !== taskId);
  // Utiliser saveSubTasks pour cohérence
  saveSubTasks(updatedTasks);
  loadAllProjectsCapacity();
};
const moveTask = (taskId, direction) => {
  const currentIndex = projectSubTasks.findIndex(t => t.id === taskId);
  const newTasks = [...projectSubTasks];
  
  if (direction === 'up' && currentIndex > 0) {
    // Échanger avec la tâche précédente
    [newTasks[currentIndex - 1], newTasks[currentIndex]] = 
    [newTasks[currentIndex], newTasks[currentIndex - 1]];
  } else if (direction === 'down' && currentIndex < newTasks.length - 1) {
    // Échanger avec la tâche suivante
    [newTasks[currentIndex], newTasks[currentIndex + 1]] = 
    [newTasks[currentIndex + 1], newTasks[currentIndex]];
  }
  
  saveSubTasks(newTasks);
};

// Modifier handleTaskClick pour gérer l'édition
const handleTaskClick = (task) => {
  if (!task) return;
  
  // Si la tâche n'est pas assignée, ouvrir directement la popup d'assignation
  if (!task.employeeId) {
    setShowAssignPopup(task);
  } else {
    // Vérifier que les dates sont valides avant de les utiliser
    const taskWithDefaults = {
      ...task,
      dateDebut: task.dateDebut || new Date().toISOString().split('T')[0],
      dateFin: task.dateFin || '',
      nom: task.nom || '',
      heuresEstimees: task.heuresEstimees || 8,
      priority: task.priority || 'normale',
      description: task.description || '',
      employeeId: task.employeeId || '',
      id: task.id
    };
    
    setSelectedTask(taskWithDefaults);
    setEditTaskForm(taskWithDefaults);
  }
};

 const handleCreateTask = () => {
    if (!newTaskForm.nom.trim() || !newTaskForm.dateDebut) {
      alert('Nom et date de début sont requis');
      return;
    }

    const newTask = {
      ...newTaskForm,
      id: Date.now().toString(),
      projectId: project.id,
      biId: project.biId,
      biReference: project.biReference,
      statut: 'planifie',
      createdAt: new Date().toISOString()
    };

    saveSubTasks([...projectSubTasks, newTask]);
    setNewTaskForm({
      nom: '', dateDebut: '', dateFin: '', description: '', 
      priority: 'normale', heuresEstimees: 8, employeeId: ''
    });
    setIsCreatingTask(false);
  };







  const markTaskAsComplete = async (taskId) => {
    // Vérifier si la tâche est déjà terminée pour éviter les doubles clics
    const task = projectSubTasks.find(t => t.id === taskId);
    if (!task || task.statut === 'termine') {
      return; // Ne rien faire si déjà terminée
    }

    const updatedTasks = projectSubTasks.map(t =>
      t.id === taskId
        ? { ...t, statut: 'termine', completedAt: new Date().toISOString() }
        : t
    );
    saveSubTasks(updatedTasks);

    // Calculer le nouvel avancement
    const totalTasks = updatedTasks.length;
    const completedTasks = updatedTasks.filter(t => t.statut === 'termine').length;
    const newProgress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    // Mettre à jour le projet avec une lecture unique (pas de listener)
    try {
      const projectsData = await loadDataOnce('projects');
      if (projectsData) {
        const projectsArray = Array.isArray(projectsData) ? projectsData : Object.values(projectsData);
        const updatedProjects = projectsArray.map(p =>
          p.id === project.id
            ? { ...p, pourcentageAvancement: newProgress }
            : p
        );
        await saveData('projects', updatedProjects);
      }
    } catch (error) {
      console.error('Erreur lors de la mise à jour du projet:', error);
    }
  };

const saveSubTasks = (updatedTasks, skipHistory = false) => {
  // Filtrer les doublons avant de sauvegarder
  const seenIds = new Set();
  const uniqueTasks = updatedTasks.filter(task => {
    if (!task || !task.id || seenIds.has(task.id)) return false;
    seenIds.add(task.id);
    return true;
  });

  // Sauvegarder l'état actuel dans l'historique AVANT de modifier (sauf si c'est un undo/redo)
  if (!skipHistory && projectSubTasks.length > 0) {
    setTasksHistory(prev => {
      const newHistory = [...prev, JSON.parse(JSON.stringify(projectSubTasks))];
      // Limiter la taille de l'historique
      if (newHistory.length > MAX_HISTORY) {
        return newHistory.slice(-MAX_HISTORY);
      }
      return newHistory;
    });
    // Vider l'historique redo quand on fait une nouvelle action
    setRedoHistory([]);
  }

  setProjectSubTasks(uniqueTasks);

  // Sauvegarder UNIQUEMENT par projet (utiliser biId partout pour cohérence)
  saveData(`subtasks/proj-${project.biId}`, uniqueTasks);
  localStorage.setItem(`seram_subtasks_proj-${project.biId}`, JSON.stringify(uniqueTasks));
};

// Fonction pour annuler (Ctrl+Z)
const undoTaskChange = () => {
  if (tasksHistory.length === 0) return;

  // Sauvegarder l'état actuel pour le redo
  setRedoHistory(prev => [...prev, JSON.parse(JSON.stringify(projectSubTasks))]);

  // Récupérer le dernier état de l'historique
  const previousState = tasksHistory[tasksHistory.length - 1];
  setTasksHistory(prev => prev.slice(0, -1));

  // Restaurer sans ajouter à l'historique
  saveSubTasks(previousState, true);
};

// Fonction pour rétablir (Ctrl+Y)
const redoTaskChange = () => {
  if (redoHistory.length === 0) return;

  // Sauvegarder l'état actuel pour le undo
  setTasksHistory(prev => [...prev, JSON.parse(JSON.stringify(projectSubTasks))]);

  // Récupérer le dernier état du redo
  const nextState = redoHistory[redoHistory.length - 1];
  setRedoHistory(prev => prev.slice(0, -1));

  // Restaurer sans ajouter à l'historique
  saveSubTasks(nextState, true);
};

const assignTaskToEmployee = (taskId, employeeId) => {
  const employee = employees.find(emp => emp.id === employeeId);
  const task = projectSubTasks.find(t => t.id === taskId);
  
  if (!employee || !task) return;
  
  let adjustedHours = task.heuresEstimees;
  const weeklyCapacity = employee.statut === 'Alternant' ? 35 : 39;
  
  // Calculer le nombre de semaines nécessaires
  const weeksNeeded = Math.ceil(adjustedHours / weeklyCapacity);

  // Calculer la date de fin en fonction du nombre de semaines
  const startDate = new Date(task.dateDebut || new Date());
  let endDate;

  // Si la tâche a déjà une date de fin définie, la conserver
  if (task.dateFin) {
    endDate = new Date(task.dateFin);
  } else {
    // Sinon, calculer la date de fin en fonction de la durée
    endDate = new Date(startDate);

    if (weeksNeeded > 1) {
      // Pour les alternants, tenir compte des semaines de formation
      if (employee.statut === 'Alternant' && employee.semainesPresence) {
        const availableWeeks = parseWeekRanges(employee.semainesPresence);
        let weeksCount = 0;
        let currentDate = new Date(startDate);

        // Parcourir jusqu'à avoir le nombre de semaines de présence nécessaires
        while (weeksCount < weeksNeeded) {
          const weekNum = getWeekNumber(currentDate);
          if (availableWeeks.includes(weekNum)) {
            weeksCount++;
          }
          currentDate.setDate(currentDate.getDate() + 7);
          endDate = new Date(currentDate);
        }
      } else {
        // Pour les CDI, simple calcul
        endDate.setDate(startDate.getDate() + (weeksNeeded * 7));
      }
    } else {
      // Même pour les tâches d'une semaine, calculer une date de fin appropriée
      const daysNeeded = Math.ceil(adjustedHours / 8); // Environ 8h par jour
      endDate.setDate(startDate.getDate() + Math.max(1, daysNeeded));
    }
  }
  
  const updatedTask = {
    ...task,
    employeeId,
    heuresEstimees: adjustedHours,
    dateFin: endDate.toISOString().split('T')[0],
    etaleSurSemaines: weeksNeeded,
    heuresParSemaine: Math.ceil(adjustedHours / weeksNeeded),
    assignedAt: new Date().toISOString(),
    assignedBy: currentUser?.username || 'Unknown'
  };
  
  const updatedTasks = projectSubTasks.map(t => 
    t.id === taskId ? updatedTask : t
  );
  
  saveSubTasks(updatedTasks);
  setShowAssignPopup(null);
  loadAllProjectsCapacity();
  
  // Message de confirmation détaillé
  let message = `Tâche de ${adjustedHours}h assignée à ${employee.prenom} ${employee.nom}.\n`;
  if (weeksNeeded > 1) {
    message += `\n📅 Étalement sur ${weeksNeeded} semaines\n`;
    message += `• Environ ${Math.ceil(adjustedHours / weeksNeeded)}h par semaine\n`;
    message += `• Du ${startDate.toLocaleDateString('fr-FR')} au ${endDate.toLocaleDateString('fr-FR')}`;
  }
  
  alert(message);
};


const assignPartialTask = (taskId, employeeId, hoursToAssign) => {
  const employee = employees.find(emp => emp.id === employeeId);
  const task = projectSubTasks.find(t => t.id === taskId);
  
  if (!employee || !task || hoursToAssign <= 0) return;
  
  // Au lieu de créer une nouvelle tâche, ajouter un segment à la tâche existante
  const newSegment = {
    id: `seg_${Date.now()}_${employeeId}`,
    employeeId: employeeId,
    employeeName: `${employee.prenom} ${employee.nom}`,
    heuresAssignees: hoursToAssign,
    startDate: calculateSegmentStartDate(task, assignedParts),
    endDate: calculateSegmentEndDate(task, assignedParts, hoursToAssign, employee)
  };
  
  // Mettre à jour la tâche avec les segments
  const updatedTasks = projectSubTasks.map(t => {
    if (t.id === taskId) {
      const segments = t.segments || [];
      return {
        ...t,
        segments: [...segments, newSegment],
        isSegmented: true,
        totalAssigned: (t.totalAssigned || 0) + hoursToAssign
      };
    }
    return t;
  });
  
  // Mettre à jour les états
  const newParts = [...assignedParts, {
    employeeId,
    employeeName: `${employee.prenom} ${employee.nom}`,
    hours: hoursToAssign
  }];
  
  setAssignedParts(newParts);
  setRemainingHours(prev => Math.max(0, prev - hoursToAssign));
  saveSubTasks(updatedTasks);
  
  // Si toutes les heures sont assignées
  if (remainingHours - hoursToAssign <= 0) {
    alert(`✅ Tâche répartie entre ${newParts.length} personnes sur la même ligne !`);
    setShowAssignPopup(null);
    setAssignedParts([]);
    setRemainingHours(0);
    setAssignmentMode('single');
  }
};


const calculateSegmentStartDate = (task, existingParts) => {
  if (existingParts.length === 0) {
    return task.dateDebut || new Date().toISOString().split('T')[0];
  }
  // Commencer après le dernier segment
  const lastSegment = existingParts[existingParts.length - 1];
  const lastEndDate = new Date(lastSegment.endDate || task.dateDebut);
  lastEndDate.setDate(lastEndDate.getDate() + 1);
  return lastEndDate.toISOString().split('T')[0];
};

const calculateSegmentEndDate = (task, existingParts, hours, employee) => {
  const startDate = new Date(calculateSegmentStartDate(task, existingParts));
  const weeklyCapacity = employee.statut === 'CDI' ? 39 : 35;
  const weeksNeeded = Math.ceil(hours / weeklyCapacity);
  
  let endDate = new Date(startDate);
  
  // Pour les alternants, tenir compte des semaines de formation
  if (employee.statut === 'Alternant' && employee.semainesPresence) {
    const availableWeeks = parseWeekRanges(employee.semainesPresence);
    let weeksCount = 0;
    let currentDate = new Date(startDate);
    
    while (weeksCount < weeksNeeded) {
      const weekNum = getWeekNumber(currentDate);
      if (availableWeeks.includes(weekNum)) {
        weeksCount++;
      }
      currentDate.setDate(currentDate.getDate() + 7);
      endDate = currentDate;
    }
  } else {
    endDate.setDate(startDate.getDate() + (weeksNeeded * 7));
  }
  
  return endDate.toISOString().split('T')[0];
};


  const generateTimeColumns = () => {
    const columns = [];
    const current = new Date();
    current.setDate(current.getDate() + (weekOffset * 7));
    
    const columnsCount = viewMode === 'week' ? 14 : 8;
    
    for (let i = 0; i < columnsCount; i++) {
      columns.push(new Date(current));
      current.setDate(current.getDate() + (viewMode === 'week' ? 1 : 7));
    }
    
    return columns;
  };

  const timeColumns = generateTimeColumns();

  // Largeur d'une colonne de jour (change avec le zoom)
  // Zoom 1 = 50px, Zoom 0.5 = 25px (colonnes plus petites), Zoom 2 = 100px (colonnes plus grandes)
  const dayColumnWidth = Math.round(50 * zoomLevel);

  // Nombre de jours visibles selon le zoom (plus de jours quand on dézoome)
  // Zoom 1 = 15 jours, Zoom 0.5 = 30 jours, Zoom 2 = 8 jours
  const visibleDays = Math.round(15 / zoomLevel);

  // Référence pour le conteneur du Gantt (pour empêcher le zoom navigateur)
  const ganttContainerRef = React.useRef(null);

  // Empêcher le zoom du navigateur sur le Gantt
  React.useEffect(() => {
    const container = ganttContainerRef.current;
    if (!container) return;

    const preventBrowserZoom = (e) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        setZoomLevel(prev => Math.min(2, Math.max(0.4, prev + delta)));
      }
    };

    container.addEventListener('wheel', preventBrowserZoom, { passive: false });
    return () => container.removeEventListener('wheel', preventBrowserZoom);
  }, []);

  // Gestionnaire de zoom avec Ctrl + molette (backup pour onWheel)
  const handleTimelineWheel = (e) => {
    // Le useEffect gère déjà le preventDefault
  };

  // Buffer de jours supplémentaires à gauche et droite pour le scroll fluide
  const bufferDays = Math.round(visibleDays * 1.5); // 1.5x de chaque côté
  const totalRenderedDays = visibleDays + (bufferDays * 2); // Total avec buffers

  // Gestionnaires pour la navigation fluide par drag sur la timeline
  const handleTimelineMouseDown = (e) => {
    // Ne pas démarrer le drag si on clique sur un bouton ou si on resize
    if (e.target.closest('button') || resizingTask) return;

    // Réinitialiser les flags de drag (utiliser refs pour détection immédiate)
    hasDraggedRef.current = false;
    isDraggingRef.current = true;
    dragStartXRef.current = e.clientX;

    setIsDraggingTimeline(true);
    setDragStartX(e.clientX);
    setDragStartOffset(smoothOffset);
    e.currentTarget.style.cursor = 'grabbing';
  };

  const handleTimelineMouseMove = (e) => {
    // Utiliser la ref pour une détection immédiate (pas d'attente du state React)
    if (!isDraggingRef.current || resizingTask) return;

    const deltaX = e.clientX - dragStartXRef.current;

    // Marquer qu'un vrai drag a eu lieu si on a bougé de plus de 5px
    if (Math.abs(deltaX) > 5) {
      hasDraggedRef.current = true;
    }

    // Déplacement fluide pixel par pixel - PAS de changement de weekOffset pendant le drag
    const newSmoothOffset = dragStartOffset + deltaX;
    setSmoothOffset(newSmoothOffset);
  };

  const handleTimelineMouseUp = () => {
    const wasDragging = isDraggingRef.current;
    isDraggingRef.current = false;

    if (wasDragging || isDraggingTimeline) {
      setIsDraggingTimeline(false);

      // Garder la position actuelle - ne pas revenir au lundi
      // Seulement recaler si on dépasse 80% du buffer
      const bufferThreshold = bufferDays * dayColumnWidth * 0.8;
      if (Math.abs(smoothOffset) > bufferThreshold) {
        const weeksToShift = Math.round(smoothOffset / (5 * dayColumnWidth));
        setWeekOffset(prev => prev - weeksToShift);
        setSmoothOffset(0);
      }
      // Sinon on garde smoothOffset tel quel - pas de snap
    }

    // Réinitialiser le flag de drag après un court délai (pour que onClick puisse le lire)
    setTimeout(() => {
      hasDraggedRef.current = false;
    }, 150);
  };

  const handleTimelineMouseLeave = () => {
    isDraggingRef.current = false;
    if (isDraggingTimeline) {
      setIsDraggingTimeline(false);
      // Garder la position - pas de snap au lundi
    }
    if (resizingTask) {
      // Annuler le resize si on quitte
      setResizingTask(null);
      setResizeEdge(null);
    }
    // Ne PAS réinitialiser hasDraggedRef ici pour éviter l'ouverture des détails
  };

  // === GESTIONNAIRES POUR LE REDIMENSIONNEMENT DES TÂCHES ===

  // Données de resize stockées dans une ref (PAS de state = PAS de re-render pendant le drag)
  const resizeDataRef = React.useRef({
    startX: 0,
    originalDate: '',
    taskId: null,
    edge: null
  });

  // État pour le delta visuel seulement (en pixels, pas en jours)
  const [resizePreviewDelta, setResizePreviewDelta] = useState(0);

  // Démarrer le redimensionnement
  const handleTaskResizeStart = (e, task, edge) => {
    e.stopPropagation();
    e.preventDefault();

    // Marquer qu'un drag a lieu pour éviter l'ouverture des détails
    hasDraggedRef.current = true;

    resizeDataRef.current = {
      startX: e.clientX,
      originalDate: edge === 'start' ? task.dateDebut : (task.dateFin || task.dateDebut),
      taskId: task.id,
      edge: edge
    };

    setResizingTask(task);
    setResizeEdge(edge);
    setResizePreviewDelta(0);
  };

  // Pendant le redimensionnement - SEULEMENT mise à jour du delta visuel (très léger)
  const handleTaskResizeMove = (e) => {
    if (!resizingTask || !resizeDataRef.current.taskId) return;

    // S'assurer que le flag est bien à true pendant le resize
    hasDraggedRef.current = true;

    const deltaX = e.clientX - resizeDataRef.current.startX;
    // Seulement mettre à jour si le delta a changé significativement (évite les micro-updates)
    if (Math.abs(deltaX - resizePreviewDelta) > 2) {
      setResizePreviewDelta(deltaX);
    }
  };

  // Terminer le redimensionnement - ICI on calcule et sauvegarde
  const handleTaskResizeEnd = () => {
    const wasResizing = resizingTask !== null;

    if (!resizingTask || resizePreviewDelta === 0) {
      setResizingTask(null);
      setResizeEdge(null);
      setResizePreviewDelta(0);
      // Réinitialiser le flag après un délai si on était en train de resize
      if (wasResizing) {
        setTimeout(() => { hasDraggedRef.current = false; }, 150);
      }
      return;
    }

    // Calculer le nombre de jours à partir du delta en pixels
    const daysDelta = Math.round(resizePreviewDelta / dayColumnWidth);

    if (daysDelta !== 0) {
      const origDate = new Date(resizeDataRef.current.originalDate);
      let newDate = new Date(origDate);

      let remaining = Math.abs(daysDelta);
      const dir = daysDelta > 0 ? 1 : -1;

      while (remaining > 0) {
        newDate.setDate(newDate.getDate() + dir);
        if (newDate.getDay() !== 0 && newDate.getDay() !== 6) remaining--;
      }

      const newDateStr = newDate.toISOString().split('T')[0];
      const edge = resizeDataRef.current.edge;
      const taskId = resizeDataRef.current.taskId;

      const updatedTasks = projectSubTasks.map(t => {
        if (t.id !== taskId) return t;

        if (edge === 'start') {
          const end = new Date(t.dateFin || t.dateDebut);
          if (newDate >= end) return t;
          return { ...t, dateDebut: newDateStr };
        } else {
          const start = new Date(t.dateDebut);
          if (newDate <= start) return t;
          return { ...t, dateFin: newDateStr };
        }
      });

      // Utiliser saveSubTasks pour la cohérence des chemins de sauvegarde
      saveSubTasks(updatedTasks);
    }

    setResizingTask(null);
    setResizeEdge(null);
    setResizePreviewDelta(0);

    // Réinitialiser le flag après un délai pour que onClick puisse le lire
    setTimeout(() => { hasDraggedRef.current = false; }, 150);
  };

  // === FONCTIONS POUR LES JALONS ===

  // Créer un jalon (milestone)
  const createMilestone = (name, date, color = 'yellow') => {
    const newMilestone = {
      id: `milestone-${Date.now()}`,
      nom: name,
      dateDebut: date,
      dateFin: date, // Même date = jalon
      isMilestone: true,
      milestoneColor: color,
      heuresEstimees: 0,
      statut: 'en_cours',
      biId: project.biId // Ajouter biId pour le filtrage correct
    };

    // Utiliser saveSubTasks pour la cohérence des chemins de sauvegarde
    saveSubTasks([...projectSubTasks, newMilestone]);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">
            Planning Gantt - {project.biReference}
          </h3>
          <p className="text-sm text-gray-600">
            {projectSubTasks.filter(t => !t.employeeId).length} tâche(s) à assigner • 
            {projectSubTasks.filter(t => t.statut === 'termine').length}/{projectSubTasks.length} terminée(s)
          </p>
        </div>
        
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setWeekOffset(weekOffset - 1)}
              className="p-1 hover:bg-white rounded transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              onClick={() => setWeekOffset(0)}
              className="px-2 py-1 text-sm hover:bg-white rounded font-medium"
            >
              Aujourd'hui
            </button>

            <button
              onClick={() => setWeekOffset(weekOffset + 1)}
              className="p-1 hover:bg-white rounded transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Indicateur de zoom */}
          <div className="flex items-center space-x-2 bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setZoomLevel(prev => Math.max(0.4, prev - 0.1))}
              className="p-1 hover:bg-white rounded transition-colors text-xs font-bold"
              title="Voir plus de jours (dézoomer)"
            >
              −
            </button>
            <span className="px-2 py-1 text-xs font-medium min-w-[60px] text-center">
              {visibleDays} jours
            </span>
            <button
              onClick={() => setZoomLevel(prev => Math.min(2, prev + 0.1))}
              className="p-1 hover:bg-white rounded transition-colors text-xs font-bold"
              title="Voir moins de jours (zoomer)"
            >
              +
            </button>
            <button
              onClick={() => setZoomLevel(1)}
              className="px-2 py-1 text-xs hover:bg-white rounded"
              title="Réinitialiser (15 jours)"
            >
              Reset
            </button>
          </div>

          {/* Boutons Annuler/Rétablir */}
          <div className="flex items-center space-x-1 bg-gray-100 rounded-lg p-1">
            <button
              onClick={undoTaskChange}
              disabled={tasksHistory.length === 0}
              className={`p-1.5 rounded transition-colors ${
                tasksHistory.length > 0
                  ? 'hover:bg-white text-gray-700'
                  : 'text-gray-300 cursor-not-allowed'
              }`}
              title={`Annuler (Ctrl+Z) - ${tasksHistory.length} action(s)`}
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
              </svg>
            </button>
            <button
              onClick={redoTaskChange}
              disabled={redoHistory.length === 0}
              className={`p-1.5 rounded transition-colors ${
                redoHistory.length > 0
                  ? 'hover:bg-white text-gray-700'
                  : 'text-gray-300 cursor-not-allowed'
              }`}
              title={`Rétablir (Ctrl+Y) - ${redoHistory.length} action(s)`}
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 10h-10a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6" />
              </svg>
            </button>
          </div>

          <button
            onClick={() => setIsCreatingTask(true)}
            className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2"
          >
            <Plus className="h-4 w-4" />
            <span>Nouvelle tâche</span>
          </button>
          {/* NOUVEAU BOUTON IMPORT */}
<button
  onClick={() => setShowImportModal(true)}
  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2"
>
  <Upload className="h-4 w-4" />
  <span>Importer CSV</span>
</button>
{/* Bouton pour créer un jalon */}
<button
  onClick={() => setIsCreatingMilestone(true)}
  className="bg-yellow-500 hover:bg-yellow-600 text-white px-4 py-2 rounded-lg flex items-center space-x-2"
  title="Ajouter un jalon de validation"
>
  <span className="text-lg">◆</span>
  <span>Jalon</span>
</button>
        </div>
      </div>

      {/* Timeline avec tâches */}
{/* Timeline Gantt - Jours ouvrés uniquement */}
<div
  ref={ganttContainerRef}
  className={`bg-white border border-gray-200 rounded-lg overflow-hidden ${
    resizingTask ? 'cursor-ew-resize' :
    isDraggingTimeline ? 'cursor-grabbing select-none' : 'cursor-grab'
  }`}
  onMouseDown={handleTimelineMouseDown}
  onMouseMove={(e) => {
    handleTimelineMouseMove(e);
    handleTaskResizeMove(e);
  }}
  onMouseUp={(e) => {
    handleTimelineMouseUp();
    handleTaskResizeEnd();
  }}
  onMouseLeave={handleTimelineMouseLeave}
>
  {/* En-tête avec mois */}
  <div className="bg-gray-100 border-b-2 border-gray-300">
    <div className="flex border-b border-gray-200">
      <div className="w-64 px-4 py-2 font-semibold text-gray-700 border-r-2 border-gray-300 flex-shrink-0 bg-gray-100 z-10">
        Tâches
      </div>
      <div className="flex-1 overflow-hidden">
        <div
          className="flex"
          style={{
            transform: `translateX(${smoothOffset - (bufferDays * dayColumnWidth)}px)`,
            transition: isDraggingTimeline ? 'none' : 'transform 0.3s ease-out'
          }}
        >
        {(() => {
          const months = {};
          const startDate = new Date();
          // Commencer plus tôt pour le buffer gauche
          startDate.setDate(startDate.getDate() - startDate.getDay() + 1 + (weekOffset * 7));
          // Reculer de bufferDays jours ouvrés
          let daysBack = 0;
          while (daysBack < bufferDays) {
            startDate.setDate(startDate.getDate() - 1);
            if (startDate.getDay() !== 0 && startDate.getDay() !== 6) daysBack++;
          }

          // Compter les jours ouvrés par mois pour totalRenderedDays
          let dayCount = 0;
          for (let i = 0; dayCount < totalRenderedDays; i++) {
            const date = new Date(startDate);
            date.setDate(startDate.getDate() + i);
            if (date.getDay() !== 0 && date.getDay() !== 6) {
              const monthKey = date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
              months[monthKey] = (months[monthKey] || 0) + 1;
              dayCount++;
            }
          }

          return Object.entries(months).map(([month, days], idx) => (
            <div
              key={idx}
              className="text-center py-2 font-medium text-gray-700 border-r border-gray-200 flex-shrink-0"
              style={{ width: `${days * dayColumnWidth}px` }}
            >
              {month}
            </div>
          ));
        })()}
        </div>
      </div>
    </div>

    {/* Ligne des jours ouvrés */}
    <div className="flex">
      <div className="w-64 px-4 py-3 text-sm text-gray-600 border-r-2 border-gray-300 bg-gray-50 flex-shrink-0 z-10">
        Durée • Assigné
      </div>
      <div className="flex-1 overflow-hidden">
        <div
          className="flex"
          style={{
            transform: `translateX(${smoothOffset - (bufferDays * dayColumnWidth)}px)`,
            transition: isDraggingTimeline ? 'none' : 'transform 0.3s ease-out'
          }}
        >
        {(() => {
          const dates = [];
          const startDate = new Date();
          startDate.setDate(startDate.getDate() - startDate.getDay() + 1 + (weekOffset * 7));
          // Reculer de bufferDays jours ouvrés
          let daysBack = 0;
          while (daysBack < bufferDays) {
            startDate.setDate(startDate.getDate() - 1);
            if (startDate.getDay() !== 0 && startDate.getDay() !== 6) daysBack++;
          }

          // Générer totalRenderedDays jours ouvrés
          for (let i = 0; dates.length < totalRenderedDays; i++) {
            const date = new Date(startDate);
            date.setDate(startDate.getDate() + i);

            if (date.getDay() !== 0 && date.getDay() !== 6) {
              dates.push(date);
            }
          }

          return dates.map((date, index) => {
            const isToday = date.toDateString() === new Date().toDateString();
            const isFriday = date.getDay() === 5;

            return (
              <div
                key={index}
                className={`px-1 py-2 text-center border-r flex-shrink-0 ${
                  isToday ? 'bg-yellow-50 border-yellow-300' :
                  isFriday ? 'bg-blue-50' : 'bg-white'
                }`}
                style={{ width: `${dayColumnWidth}px` }}
              >
                <div className="text-xs font-medium text-gray-700">
                  {date.toLocaleDateString('fr-FR', { weekday: 'short' })}
                </div>
                <div className="text-sm font-semibold">
                  {date.getDate()}
                </div>
                {isToday && (
                  <div className="w-full h-0.5 bg-red-500 mt-1"></div>
                )}
              </div>
            );
          });
        })()}
        </div>
      </div>
    </div>
  </div>

{/* Corps du Gantt */}
<div className="relative">
  {projectSubTasks.length === 0 ? (
    <div className="text-center py-8 text-gray-500">
      Aucune tâche créée. Importez depuis GanttProject ou créez manuellement.
    </div>
  ) : (
    <div>
      {projectSubTasks.map((task, index) => {
        // Ne pas afficher les sous-parties si c'est une tâche partielle
        if (task.isPartial) return null;
        
        const display = getTaskDisplay(task);
        const taskStartDate = new Date(task.dateDebut);
        const taskEndDate = task.dateFin ? new Date(task.dateFin) : new Date(taskStartDate);
        
        // Fonction pour calculer la position en jours ouvrés (depuis le début du buffer)
        const getWorkingDaysFromStart = (targetDate) => {
          const timelineStart = new Date();
          timelineStart.setDate(timelineStart.getDate() - timelineStart.getDay() + 1 + (weekOffset * 7));
          // Reculer de bufferDays jours ouvrés pour correspondre au buffer
          let daysBack = 0;
          while (daysBack < bufferDays) {
            timelineStart.setDate(timelineStart.getDate() - 1);
            if (timelineStart.getDay() !== 0 && timelineStart.getDay() !== 6) daysBack++;
          }

          let workDays = 0;
          let current = new Date(timelineStart);

          while (current < targetDate) {
            if (current.getDay() !== 0 && current.getDay() !== 6) {
              workDays++;
            }
            current.setDate(current.getDate() + 1);
          }

          return workDays;
        };
        
        // Fonction pour calculer la durée en jours ouvrés
        const getWorkingDaysBetween = (start, end) => {
          let count = 0;
          let current = new Date(start);
          
          while (current <= end) {
            if (current.getDay() !== 0 && current.getDay() !== 6) {
              count++;
            }
            current.setDate(current.getDate() + 1);
          }
          
          return count;
        };
        
        // Calculer la position temporelle pour les indicateurs
        const timelineStart = new Date();
        timelineStart.setDate(timelineStart.getDate() - timelineStart.getDay() + 1 + (weekOffset * 7));
        // Reculer de bufferDays pour le début
        let daysBackForIndicators = 0;
        while (daysBackForIndicators < bufferDays) {
          timelineStart.setDate(timelineStart.getDate() - 1);
          if (timelineStart.getDay() !== 0 && timelineStart.getDay() !== 6) daysBackForIndicators++;
        }
        const timelineEnd = new Date(timelineStart);
        timelineEnd.setDate(timelineEnd.getDate() + Math.ceil(totalRenderedDays * 1.4)); // jours calendaires pour totalRenderedDays ouvrés

        const isInPast = taskEndDate < timelineStart;
        const isInFuture = taskStartDate > timelineEnd;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const isLate = taskEndDate < today && task.statut !== 'termine';
        const isCompleted = task.statut === 'termine';

        return (
          <div
            key={task.id}
            className={`flex border-b border-gray-200 hover:bg-gray-50 group relative ${isLate ? 'bg-red-50' : ''}`}
            style={{ height: '50px' }}
          >
            {/* Info tâche avec indicateurs */}
            <div className={`w-64 px-3 py-2 border-r-2 border-gray-300 flex items-center justify-between flex-shrink-0 z-10 relative ${isLate ? 'bg-red-50' : 'bg-white'}`}>
              {/* Indicateurs de position temporelle */}
              <div className="flex items-center space-x-1 mr-2">
                {isInPast && (
                  <div className="w-5 h-5 bg-gray-500 rounded flex items-center justify-center" title="Tâche dans le passé">
                    <ChevronLeft className="h-3 w-3 text-white" />
                  </div>
                )}
                {isInFuture && (
                  <div className="w-5 h-5 bg-blue-500 rounded flex items-center justify-center" title="Tâche dans le futur">
                    <ChevronRight className="h-3 w-3 text-white" />
                  </div>
                )}
                {isCompleted && (
                  <div className="w-5 h-5 bg-green-500 rounded flex items-center justify-center" title="Tâche validée">
                    <Check className="h-3 w-3 text-white" />
                  </div>
                )}
                {isLate && (
                  <div className="w-5 h-5 bg-red-500 rounded flex items-center justify-center animate-pulse" title="Tâche en retard">
                    <AlertCircle className="h-3 w-3 text-white" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate" title={task.nom}>
                  #{index + 1} {task.nom}
                  {task.isSegmented && (
                    <span className="ml-2 px-2 py-0.5 bg-purple-100 text-purple-700 text-xs rounded">
                      Divisée ({task.segments?.length || 0} parties)
                    </span>
                  )}
                </div>
                <div className="text-xs text-gray-500">
                  {task.heuresEstimees}h •
                  {task.isSegmented ? ' Multiple assignations' :
                   task.employeeId ? display.employeeName : ' Non assigné'}
                </div>
              </div>
              {!task.employeeId && !task.isSegmented && (
                <button
                  onClick={() => setShowAssignPopup(task)}
                  className="ml-2 px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs hover:bg-blue-200"
                >
                  Assigner
                </button>
              )}
            </div>
            
            {/* Timeline */}
            <div className="flex-1 relative overflow-hidden" style={{ width: `${visibleDays * dayColumnWidth}px` }}>
              {/* Grille de fond avec buffer */}
              <div
                className="absolute inset-0 flex"
                style={{
                  transform: `translateX(${smoothOffset - (bufferDays * dayColumnWidth)}px)`,
                  transition: isDraggingTimeline ? 'none' : 'transform 0.3s ease-out',
                  width: `${totalRenderedDays * dayColumnWidth}px`
                }}
              >
                {Array.from({length: totalRenderedDays}).map((_, i) => (
                  <div
                    key={i}
                    className="border-r border-gray-100 flex-shrink-0"
                    style={{ width: `${dayColumnWidth}px` }}
                  />
                ))}
              </div>

              {/* Message si tâche hors vue */}
              {(isInPast || isInFuture) && (
                <div className="absolute inset-0 flex items-center justify-center z-20">
                  <span className={`text-xs px-2 py-1 rounded ${isInPast ? 'bg-gray-200 text-gray-600' : 'bg-blue-100 text-blue-600'}`}>
                    {isInPast ? '← Tâche terminée le ' + taskEndDate.toLocaleDateString('fr-FR') : 'Début le ' + taskStartDate.toLocaleDateString('fr-FR') + ' →'}
                  </span>
                </div>
              )}

              {/* Affichage selon le type de tâche - seulement si visible */}
              {!isInPast && !isInFuture && (
                <div
                  className="absolute inset-0"
                  style={{
                    transform: `translateX(${smoothOffset - (bufferDays * dayColumnWidth)}px)`,
                    transition: isDraggingTimeline ? 'none' : 'transform 0.3s ease-out',
                    width: `${totalRenderedDays * dayColumnWidth}px`
                  }}
                >
                  {task.isSegmented && task.segments ? (
                    // Affichage des segments multiples
                    task.segments.map((segment, segIdx) => {
                      const segmentEmployee = employees.find(e => e.id === segment.employeeId);
                      const segmentStartDate = new Date(segment.startDate || task.dateDebut);
                      const segmentEndDate = new Date(segment.endDate || segmentStartDate);

                      const startPosition = getWorkingDaysFromStart(segmentStartDate);
                      const duration = getWorkingDaysBetween(segmentStartDate, segmentEndDate);

                      if (startPosition >= totalRenderedDays || startPosition + duration <= 0) return null;

                      const leftPos = Math.max(0, startPosition) * dayColumnWidth;
                      const width = Math.min(duration, totalRenderedDays - Math.max(0, startPosition)) * dayColumnWidth;

                      // Couleur unique pour chaque employé
                      const colors = getEmployeeColor(segment.employeeId);

                      return (
                        <div
                          key={segment.id}
                          data-task-bar="true"
                          className={`absolute top-3 h-6 ${colors.bg} ${colors.text} rounded shadow-sm hover:shadow-md cursor-pointer transition-all flex items-center px-2 text-xs font-medium overflow-hidden border ${colors.bg.replace('100', '300')}`}
                          style={{
                            left: `${leftPos}px`,
                            width: `${width}px`,
                            zIndex: 10 + segIdx
                          }}
                          onClick={() => {
                            if (!hasDraggedRef.current && !resizingTask) handleTaskClick(task);
                          }}
                          title={`${segment.employeeName} - ${segment.heuresAssignees}h`}
                        >
                          <span className="font-bold mr-1">
                            {segmentEmployee?.prenom?.[0]}{segmentEmployee?.nom?.[0]}
                          </span>
                          <span className="truncate">
                            {segment.heuresAssignees}h
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    // Affichage normal pour tâche non segmentée ou jalon
                    (() => {
                      const startPosition = getWorkingDaysFromStart(taskStartDate);
                      const duration = getWorkingDaysBetween(taskStartDate, taskEndDate);

                      if (startPosition >= totalRenderedDays || startPosition + duration <= 0) return null;

                      const leftPos = Math.max(0, startPosition) * dayColumnWidth;
                      const width = Math.min(duration, totalRenderedDays - Math.max(0, startPosition)) * dayColumnWidth;

                      // Si c'est un jalon (milestone), afficher un losange
                      if (task.isMilestone) {
                        const milestoneColors = {
                          yellow: 'bg-yellow-400 border-yellow-600',
                          green: 'bg-green-400 border-green-600',
                          red: 'bg-red-400 border-red-600',
                          blue: 'bg-blue-400 border-blue-600',
                          purple: 'bg-purple-400 border-purple-600'
                        };
                        const colorClass = milestoneColors[task.milestoneColor] || milestoneColors.yellow;

                        return (
                          <div
                            data-task-bar="true"
                            className="absolute top-2 cursor-pointer group"
                            style={{
                              left: `${leftPos + (dayColumnWidth / 2) - 10}px`,
                              zIndex: 15
                            }}
                            onClick={() => {
                              if (!hasDraggedRef.current && !resizingTask) handleTaskClick(task);
                            }}
                            title={`Jalon: ${task.nom}`}
                          >
                            {/* Losange */}
                            <div
                              className={`w-5 h-5 ${colorClass} border-2 shadow-md hover:shadow-lg transform rotate-45 transition-all hover:scale-110`}
                            />
                            {/* Label du jalon au survol */}
                            <div className="absolute left-1/2 -translate-x-1/2 top-7 bg-gray-800 text-white text-xs px-2 py-1 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity z-20">
                              {task.nom}
                            </div>
                          </div>
                        );
                      }

                      // Tâche normale avec poignées de redimensionnement
                      let barColor = 'bg-blue-500';
                      if (task.statut === 'termine') barColor = 'bg-green-500';
                      else if (task.priority === 'urgente') barColor = 'bg-red-500';
                      else if (task.priority === 'haute') barColor = 'bg-orange-500';
                      else if (!task.employeeId) barColor = 'bg-gray-400';

                      const isBeingResized = resizingTask?.id === task.id;

                      // Calculer la position/taille avec le delta de preview
                      let displayLeft = leftPos;
                      let displayWidth = Math.max(width, 20);

                      if (isBeingResized && resizePreviewDelta !== 0) {
                        if (resizeEdge === 'start') {
                          // Déplacer le début : left change, width change inversement
                          displayLeft = leftPos + resizePreviewDelta;
                          displayWidth = Math.max(width - resizePreviewDelta, 20);
                        } else {
                          // Déplacer la fin : width change
                          displayWidth = Math.max(width + resizePreviewDelta, 20);
                        }
                      }

                      return (
                        <div
                          data-task-bar="true"
                          className={`absolute top-3 h-6 ${barColor} rounded shadow-sm hover:shadow-md cursor-pointer flex items-center text-white text-xs font-medium overflow-visible group ${isBeingResized ? 'ring-2 ring-yellow-400 shadow-lg' : ''}`}
                          style={{
                            left: `${displayLeft}px`,
                            width: `${displayWidth}px`,
                            zIndex: isBeingResized ? 50 : 10,
                            transition: isBeingResized ? 'none' : 'all 0.15s ease-out'
                          }}
                          onClick={(e) => {
                            if (!hasDraggedRef.current && !resizingTask) handleTaskClick(task);
                          }}
                          title={`${task.nom} - ${duration} jour(s) ouvré(s)`}
                        >
                          {/* Poignée de redimensionnement GAUCHE */}
                          <div
                            className="absolute left-0 top-0 bottom-0 w-3 cursor-ew-resize hover:bg-white hover:bg-opacity-30 rounded-l flex items-center justify-center opacity-0 group-hover:opacity-100"
                            onMouseDown={(e) => handleTaskResizeStart(e, task, 'start')}
                            title="Glisser pour modifier le début"
                          >
                            <div className="w-0.5 h-4 bg-white bg-opacity-70 rounded" />
                          </div>

                          {/* Contenu de la barre */}
                          <div className="flex-1 flex items-center justify-center px-2 overflow-hidden">
                            {displayWidth > 60 && task.employeeId && display.initials && (
                              <span>{display.initials}</span>
                            )}
                            {displayWidth > 40 && !task.employeeId && (
                              <span className="text-[10px]">?</span>
                            )}
                            {task.statut === 'termine' && displayWidth > 30 && (
                              <CheckCircle className="h-3 w-3 ml-auto" />
                            )}
                          </div>

                          {/* Poignée de redimensionnement DROITE */}
                          <div
                            className="absolute right-0 top-0 bottom-0 w-3 cursor-ew-resize hover:bg-white hover:bg-opacity-30 rounded-r flex items-center justify-center opacity-0 group-hover:opacity-100"
                            onMouseDown={(e) => handleTaskResizeStart(e, task, 'end')}
                            title="Glisser pour modifier la fin"
                          >
                            <div className="w-0.5 h-4 bg-white bg-opacity-70 rounded" />
                          </div>
                        </div>
                      );
                    })()
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  )}
    {/* Ligne verticale aujourd'hui */}
    {(() => {
      const today = new Date();
      const timelineStart = new Date();
      timelineStart.setDate(timelineStart.getDate() - timelineStart.getDay() + 1 + (weekOffset * 7));
      // Reculer de bufferDays jours ouvrés
      let daysBack = 0;
      while (daysBack < bufferDays) {
        timelineStart.setDate(timelineStart.getDate() - 1);
        if (timelineStart.getDay() !== 0 && timelineStart.getDay() !== 6) daysBack++;
      }

      let workDays = 0;
      let current = new Date(timelineStart);

      while (current < today) {
        if (current.getDay() !== 0 && current.getDay() !== 6) {
          workDays++;
        }
        current.setDate(current.getDate() + 1);
      }

      if (workDays >= 0 && workDays < totalRenderedDays) {
        return (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-red-500 opacity-70"
            style={{
              left: `${264 + workDays * dayColumnWidth}px`,
              transform: `translateX(${smoothOffset - (bufferDays * dayColumnWidth)}px)`,
              transition: isDraggingTimeline ? 'none' : 'transform 0.3s ease-out',
              zIndex: 20
            }}
          />
        );
      }
      return null;
    })()}
  </div>
  
  {/* Légende */}
  <div className="px-4 py-3 bg-gray-50 border-t flex flex-wrap items-center gap-4 text-xs">
    <span className="font-semibold text-gray-700">Barres:</span>
    <div className="flex items-center gap-2">
      <div className="w-4 h-4 bg-blue-500 rounded"></div>
      <span>Normal</span>
    </div>
    <div className="flex items-center gap-2">
      <div className="w-4 h-4 bg-orange-500 rounded"></div>
      <span>Haute priorité</span>
    </div>
    <div className="flex items-center gap-2">
      <div className="w-4 h-4 bg-red-500 rounded"></div>
      <span>Urgent</span>
    </div>
    <div className="flex items-center gap-2">
      <div className="w-4 h-4 bg-green-500 rounded"></div>
      <span>Terminé</span>
    </div>
    <div className="flex items-center gap-2">
      <div className="w-4 h-4 bg-gray-400 rounded"></div>
      <span>Non assigné</span>
    </div>
    <span className="ml-4 font-semibold text-gray-700">Indicateurs:</span>
    <div className="flex items-center gap-2">
      <div className="w-4 h-4 bg-gray-500 rounded flex items-center justify-center">
        <ChevronLeft className="h-3 w-3 text-white" />
      </div>
      <span>Dans le passé</span>
    </div>
    <div className="flex items-center gap-2">
      <div className="w-4 h-4 bg-blue-500 rounded flex items-center justify-center">
        <ChevronRight className="h-3 w-3 text-white" />
      </div>
      <span>Dans le futur</span>
    </div>
    <div className="flex items-center gap-2">
      <div className="w-4 h-4 bg-green-500 rounded flex items-center justify-center">
        <Check className="h-3 w-3 text-white" />
      </div>
      <span>Validée</span>
    </div>
    <div className="flex items-center gap-2">
      <div className="w-4 h-4 bg-red-500 rounded flex items-center justify-center">
        <AlertCircle className="h-3 w-3 text-white" />
      </div>
      <span>En retard</span>
    </div>
    <div className="flex items-center gap-2 ml-4">
      <div className="w-4 h-4 bg-yellow-400 transform rotate-45 border border-yellow-600" />
      <span>Jalon</span>
    </div>
    <span className="ml-auto text-gray-500 italic">Ctrl + molette • Glisser pour naviguer • Bords des tâches pour redimensionner</span>
  </div>
</div>
{/* Modal d'import CSV */}
{showImportModal && (
  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
    <div className="bg-white rounded-xl p-6 w-full max-w-2xl">
      <div className="flex justify-between mb-4">
        <h3 className="text-xl font-semibold">Importer depuis GanttProject</h3>
        <button onClick={() => setShowImportModal(false)}>
          <X className="h-6 w-6" />
        </button>
      </div>

      <div className="space-y-4">
        <div className="border-2 border-dashed border-gray-300 rounded-lg p-8">
          <input
            type="file"
            accept=".csv"
            onChange={handleFileUpload}
            className="hidden"
            id="csv-upload"
          />
          <label htmlFor="csv-upload" className="cursor-pointer flex flex-col items-center">
            <FileText className="h-12 w-12 text-gray-400 mb-3" />
            <span className="text-sm font-medium">Cliquez pour sélectionner un CSV</span>
          </label>
        </div>

        {importStatus && (
          <div className="p-3 bg-green-50 text-green-700 rounded">
            {importStatus}
          </div>
        )}

        {parsedTasks.length > 0 && (
          <div className="max-h-64 overflow-y-auto border rounded">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="p-2 text-left">Nom</th>
                  <th className="p-2">Début</th>
                  <th className="p-2">Heures</th>
                </tr>
              </thead>
              <tbody>
                {parsedTasks.map((task, idx) => (
                  <tr key={idx} className="border-b">
                    <td className="p-2">{task.nom}</td>
                    <td className="p-2 text-center">
                      {new Date(task.dateDebut).toLocaleDateString('fr-FR')}
                    </td>
                    <td className="p-2 text-center">{task.heuresEstimees}h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex gap-3 mt-6">
        <button
          onClick={() => setShowImportModal(false)}
          className="flex-1 px-4 py-2 border rounded-lg"
        >
          Annuler
        </button>
        <button
          onClick={importTasks}
          disabled={parsedTasks.length === 0}
          className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg disabled:bg-gray-300"
        >
          Importer {parsedTasks.length} tâches
        </button>
      </div>
    </div>
  </div>
)}

{/* Modal de création de jalon */}
{isCreatingMilestone && (
  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
    <div className="bg-white rounded-xl p-6 w-full max-w-md">
      <div className="flex justify-between mb-4">
        <h3 className="text-xl font-semibold flex items-center gap-2">
          <span className="text-yellow-500 text-2xl">◆</span>
          Créer un jalon
        </h3>
        <button onClick={() => setIsCreatingMilestone(false)}>
          <X className="h-6 w-6" />
        </button>
      </div>

      <form onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.target);
        const name = formData.get('milestoneName');
        const date = formData.get('milestoneDate');
        const color = formData.get('milestoneColor');
        if (name && date) {
          createMilestone(name, date, color);
          setIsCreatingMilestone(false);
        }
      }} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Nom du jalon *</label>
          <input
            type="text"
            name="milestoneName"
            placeholder="Ex: Validation client, Livraison v1..."
            className="w-full border rounded-lg p-2"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Date *</label>
          <input
            type="date"
            name="milestoneDate"
            className="w-full border rounded-lg p-2"
            defaultValue={new Date().toISOString().split('T')[0]}
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Couleur</label>
          <div className="flex gap-2">
            {[
              { value: 'yellow', class: 'bg-yellow-400', label: 'Jaune' },
              { value: 'green', class: 'bg-green-400', label: 'Vert' },
              { value: 'red', class: 'bg-red-400', label: 'Rouge' },
              { value: 'blue', class: 'bg-blue-400', label: 'Bleu' },
              { value: 'purple', class: 'bg-purple-400', label: 'Violet' }
            ].map(c => (
              <label key={c.value} className="cursor-pointer">
                <input
                  type="radio"
                  name="milestoneColor"
                  value={c.value}
                  defaultChecked={c.value === 'yellow'}
                  className="sr-only peer"
                />
                <div
                  className={`w-8 h-8 ${c.class} rounded transform rotate-45 border-2 border-transparent peer-checked:border-gray-800 peer-checked:scale-110 transition-all`}
                  title={c.label}
                />
              </label>
            ))}
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            type="button"
            onClick={() => setIsCreatingMilestone(false)}
            className="flex-1 px-4 py-2 border rounded-lg"
          >
            Annuler
          </button>
          <button
            type="submit"
            className="flex-1 px-4 py-2 bg-yellow-500 hover:bg-yellow-600 text-white rounded-lg"
          >
            Créer le jalon
          </button>
        </div>
      </form>
    </div>
  </div>
)}

      {/* Popup d'assignation avec capacité */}
      {showAssignPopup && (
  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
    <div className="bg-white rounded-xl p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto">
      <h3 className="text-lg font-semibold mb-4">
        Assigner : {showAssignPopup.nom}
      </h3>
      <p className="text-sm text-gray-600 mb-4">
        Durée estimée : {showAssignPopup.heuresEstimees}h
      </p>
      {/* Après "Durée estimée : {showAssignPopup.heuresEstimees}h" */}
{showAssignPopup.heuresEstimees > 40 && (
  <div className="bg-purple-50 border border-purple-200 rounded-lg p-3 mb-4">
    <h4 className="font-medium text-purple-900 mb-2">Mode d'assignation</h4>
    <div className="flex gap-2">
      <button
        onClick={() => {
          setAssignmentMode('single');
          setAssignedParts([]);
          setRemainingHours(showAssignPopup.heuresEstimees);
        }}
        className={`px-3 py-1.5 rounded ${
          assignmentMode === 'single' 
            ? 'bg-purple-600 text-white' 
            : 'bg-white text-purple-600 border border-purple-300'
        }`}
      >
        👤 Une personne (étalement)
      </button>
      <button
        onClick={() => {
          setAssignmentMode('split');
          setAssignedParts([]);
          setRemainingHours(showAssignPopup.heuresEstimees);
        }}
        className={`px-3 py-1.5 rounded ${
          assignmentMode === 'split' 
            ? 'bg-purple-600 text-white' 
            : 'bg-white text-purple-600 border border-purple-300'
        }`}
      >
        👥 Diviser entre plusieurs
      </button>
    </div>
  </div>
)}
      
      <div className="space-y-3">
        {employees.map((emp) => {
            const weeklyCapacity = emp.statut === 'CDI' ? 39 : 35;
          // Vérifier la disponibilité de l'alternant
          // Vérifier la disponibilité de l'alternant
let isAvailableForTask = true;
let unavailableReason = '';

if (emp.statut === 'Alternant' && emp.semainesPresence) {
  const availableWeeks = parseWeekRanges(emp.semainesPresence);
  
  // Vérifier sur TOUTE la durée de la tâche, pas juste le début
  const startDate = new Date(showAssignPopup.dateDebut || new Date());
  const endDate = showAssignPopup.dateFin ? new Date(showAssignPopup.dateFin) : new Date(startDate);
  
  // Si pas de date de fin, estimer la durée
  if (!showAssignPopup.dateFin && showAssignPopup.heuresEstimees) {
    const daysNeeded = Math.ceil((showAssignPopup.heuresEstimees || 8) / 8);
    endDate.setDate(startDate.getDate() + daysNeeded);
  }
  
  // Vérifier s'il y a AU MOINS une semaine où il est présent
  let hasAvailableWeek = false;
  let currentDate = new Date(startDate);
  
  while (currentDate <= endDate) {
    const weekNum = getWeekNumber(currentDate);
    if (availableWeeks.includes(weekNum)) {
      hasAvailableWeek = true;
      break;
    }
    currentDate.setDate(currentDate.getDate() + 7);
  }
  
  // Ne bloquer QUE s'il n'est JAMAIS disponible pendant la période
  if (!hasAvailableWeek) {
    isAvailableForTask = false;
    const startWeek = getWeekNumber(startDate);
    unavailableReason = `En formation sur toute la période (semaines ${startWeek}-${getWeekNumber(endDate)})`;
  }
}
          
          // MODIFICATION ICI : Permettre l'assignation même si non disponible
          if (!isAvailableForTask) {
            return (
              <div
                key={emp.id}
                onClick={() => {
                  if (window.confirm(`Attention : ${emp.prenom} ${emp.nom} est ${unavailableReason}.\n\nVoulez-vous quand même lui assigner cette tâche ?`)) {
                    assignTaskToEmployee(showAssignPopup.id, emp.id);
                  }
                }}
                className="p-4 border-2 border-orange-200 bg-orange-50 rounded-lg cursor-pointer hover:border-orange-400 hover:bg-orange-100 transition-all"
              >
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-orange-200 rounded-full flex items-center justify-center">
                      <span className="text-orange-600 font-semibold">
                        {emp.prenom?.[0]}{emp.nom?.[0]}
                      </span>
                    </div>
                    <div>
                      <div className="font-medium text-gray-700">{emp.prenom} {emp.nom}</div>
                      <div className="text-sm text-gray-500">{emp.statut}</div>
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <div className="text-sm font-medium text-orange-600">
                      ⚠ Non disponible
                    </div>
                    <div className="text-xs text-gray-500">
                      {unavailableReason}
                    </div>
                    <div className="text-xs text-orange-700 mt-1 font-medium">
                      Cliquer pour assigner quand même
                    </div>
                  </div>
                </div>
              </div>
            );
          }
          
          // Pour les employés disponibles - utiliser la capacité par semaine
          const capacity = allProjectsCapacity[emp.id] || { 
  totalAssigned: 0, 
  weeklyCapacity: emp.statut === 'CDI' ? 39 : 35,
  available: emp.statut === 'CDI' ? 39 : 35,
  taskDetails: [],
  weeklyBreakdown: []
};

let adjustedCapacity = capacity;

// Pour TOUS les employés, filtrer selon la période de la tâche
if (capacity.weeklyBreakdown && capacity.weeklyBreakdown.length > 0) {
  const taskStartDate = new Date(showAssignPopup.dateDebut || new Date());
  const taskEndDate = showAssignPopup.dateFin ? new Date(showAssignPopup.dateFin) : new Date(taskStartDate);
  
  if (!showAssignPopup.dateFin && showAssignPopup.heuresEstimees) {
    const daysNeeded = Math.ceil((showAssignPopup.heuresEstimees || 8) / 8);
    taskEndDate.setDate(taskStartDate.getDate() + daysNeeded);
  }
  
  const taskStartWeek = getWeekNumber(taskStartDate);
  const taskEndWeek = getWeekNumber(taskEndDate);
  
  // Filtrer pour avoir seulement les semaines de la tâche
  const relevantWeeks = capacity.weeklyBreakdown.filter(w => {
    return w.weekNumber >= taskStartWeek && 
           w.weekNumber <= taskEndWeek + 1;
  });
  
  // Filtrer aussi les taskDetails pour ne garder que celles de la période
  const relevantTaskDetails = [];
  relevantWeeks.forEach(week => {
    if (week.tasks && week.tasks.length > 0) {
      relevantTaskDetails.push(...week.tasks);
    }
  });
  
  // Pour les alternants, filtrer aussi par disponibilité
  if (emp.statut === 'Alternant') {
    const availableWeeksOnly = relevantWeeks.filter(w => w.isAvailable);
    
    const totalAvailable = availableWeeksOnly.reduce((sum, w) => sum + w.available, 0);
    const totalCapacity = availableWeeksOnly.reduce((sum, w) => sum + w.capacity, 0);
    const totalAssigned = availableWeeksOnly.reduce((sum, w) => sum + w.assigned, 0);
    
    adjustedCapacity = {
      ...capacity,
      available: totalAvailable,
      totalCapacity: totalCapacity,
      totalAssigned: totalAssigned,
      weeklyBreakdown: relevantWeeks,
      taskDetails: relevantTaskDetails // Seulement les tâches de la période
    };
  } else {
    // Pour les CDI, calculer sur les semaines pertinentes
    const totalAvailable = relevantWeeks.reduce((sum, w) => sum + w.available, 0);
    const totalCapacity = relevantWeeks.reduce((sum, w) => sum + w.capacity, 0);
    const totalAssigned = relevantWeeks.reduce((sum, w) => sum + w.assigned, 0);
    
    adjustedCapacity = {
      ...capacity,
      available: totalAvailable,
      totalCapacity: totalCapacity,
      totalAssigned: totalAssigned,
      weeklyBreakdown: relevantWeeks,
      taskDetails: relevantTaskDetails // Seulement les tâches de la période
    };
  }
}
// Pas de else ! On garde adjustedCapacity = capacity pour les CDI

// AJOUTEZ ICI : Analyse des semaines pour la tâche
let taskWeekAnalysis = null;
if (emp.statut === 'Alternant' && showAssignPopup.dateDebut) {
  const startDate = new Date(showAssignPopup.dateDebut);
  const endDate = showAssignPopup.dateFin ? new Date(showAssignPopup.dateFin) : new Date(startDate);
  const availableWeeks = parseWeekRanges(emp.semainesPresence || '');
  
  taskWeekAnalysis = [];
  
  // Si pas de date de fin, analyser sur la durée estimée
  if (!showAssignPopup.dateFin && showAssignPopup.heuresEstimees) {
    const daysNeeded = Math.ceil((showAssignPopup.heuresEstimees || 8) / 8);
    endDate.setDate(startDate.getDate() + daysNeeded);
  }
  
  // Analyser toute la période de la tâche
  let currentDate = new Date(startDate);
  
  while (currentDate <= endDate) {
    const weekNum = getWeekNumber(currentDate);
    const isPresent = availableWeeks.includes(weekNum);
    
    // Obtenir le lundi de cette semaine
    const monday = new Date(currentDate);
    monday.setDate(monday.getDate() - monday.getDay() + 1);
    
    if (!taskWeekAnalysis.find(w => w.week === weekNum)) {
      taskWeekAnalysis.push({
        week: weekNum,
        present: isPresent,
        dates: monday.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }),
        isPast: monday < new Date() // Vérifier si c'est dans le passé
      });
    }
    
    currentDate.setDate(currentDate.getDate() + 7);
  }
}

// Ensuite, utilisez adjustedCapacity au lieu de capacity dans le reste du code
// Calculer avec ajustement automatique
let canAssign = true;
let needsSpread = false;

let capacityWarning = '';
let adjustedTaskHours = showAssignPopup.heuresEstimees || 8;
let distributionPlan = []; // AJOUTEZ CETTE LIGNE
if (adjustedTaskHours > adjustedCapacity.available) {
  needsSpread = true;
  capacityWarning = `📊 Étalement nécessaire : ${Math.ceil(adjustedTaskHours / weeklyCapacity)} semaines`;
}
// Ajuster les heures selon le type d'employé
if (showAssignPopup.heuresEstimees === 40 || showAssignPopup.heuresEstimees === 39 || showAssignPopup.heuresEstimees === 35) {
  if (emp.statut === 'Alternant') {
    adjustedTaskHours = 35;
    if (showAssignPopup.heuresEstimees !== 35) {
      capacityWarning = `📊 Heures ajustées : ${showAssignPopup.heuresEstimees}h → 35h (Alternant)`;
    }
  } else if (emp.statut === 'CDI') {
    adjustedTaskHours = 39;
    if (showAssignPopup.heuresEstimees !== 39) {
      capacityWarning = `📊 Heures ajustées : ${showAssignPopup.heuresEstimees}h → 39h (CDI)`;
    }
  }
}

// Maintenant vérifier avec les heures ajustées
if (adjustedCapacity.weeklyBreakdown && adjustedCapacity.weeklyBreakdown.length > 0) {
  let remainingHours = adjustedTaskHours;
  let totalAvailableHours = 0;
  
  adjustedCapacity.weeklyBreakdown.forEach(week => {
    if (remainingHours > 0 && week.available > 0) {
      const hoursThisWeek = Math.min(remainingHours, week.available);
      totalAvailableHours += hoursThisWeek;
      remainingHours -= hoursThisWeek;
    }
  });
  
  canAssign = totalAvailableHours >= adjustedTaskHours;
} else {
  canAssign = adjustedCapacity.available >= adjustedTaskHours;
}
const loadPercentage = Math.round((adjustedCapacity.totalAssigned / (adjustedCapacity.totalCapacity || adjustedCapacity.weeklyCapacity)) * 100);
          
          return (
            <div
    key={emp.id}
    className={`p-4 border-2 rounded-lg transition-all border-gray-200 hover:border-blue-400 hover:bg-blue-50 ${
      assignmentMode === 'single' ? 'cursor-pointer' : ''
    }`}
    onClick={assignmentMode === 'single' ? () => assignTaskToEmployee(showAssignPopup.id, emp.id) : undefined}
  >
    <div className="flex justify-between items-start mb-2">
      <div className="flex items-center space-x-3">
        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
          <span className="text-blue-600 font-semibold">
            {emp.prenom?.[0]}{emp.nom?.[0]}
          </span>
        </div>
        <div>
          <div className="font-medium">{emp.prenom} {emp.nom}</div>
          <div className="text-sm text-gray-500">{emp.statut}</div>
        </div>
      </div>
      
      <div className="text-right">
        <div className={`text-lg font-bold ${
          adjustedCapacity.available > 0 ? 'text-green-600' : 'text-red-600'
        }`}>
          {adjustedCapacity.available}h/{adjustedCapacity.totalCapacity}h
        </div>
        <div className="text-sm text-gray-500">
          {adjustedCapacity.available}h disponibles
        </div>
      </div>
    </div>
              
{assignmentMode === 'split' && (
      <button
        onClick={(e) => {
          e.stopPropagation(); // Empêche le clic de remonter à la div parent
          const maxHours = Math.min(
            remainingHours || showAssignPopup.heuresEstimees,
            adjustedCapacity.available
          );
          if (maxHours > 0) {
            assignPartialTask(showAssignPopup.id, emp.id, maxHours);
          } else {
            alert('Aucune heure disponible pour cet employé');
          }
        }}
        className="mt-3 w-full bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-medium disabled:bg-gray-300"
        disabled={remainingHours <= 0 || adjustedCapacity.available <= 0}
      >
        Assigner {Math.min(remainingHours || showAssignPopup.heuresEstimees, adjustedCapacity.available)}h 
        ({Math.round((Math.min(remainingHours || showAssignPopup.heuresEstimees, adjustedCapacity.available) / showAssignPopup.heuresEstimees) * 100)}%)
      </button>
    )}



              {/* Vue détaillée par semaine si disponible */}
              {adjustedCapacity.weeklyBreakdown && adjustedCapacity.weeklyBreakdown.length > 0 && (
  <div className="mb-3 space-y-1">
    <div className="text-xs font-medium text-gray-700">Charge par semaine :</div>
    {adjustedCapacity.weeklyBreakdown.slice(0, 3).map((week, idx) => {
                    const weekLoadPercent = week.capacity > 0 ? (week.assigned / week.capacity) * 100 : 0;
                    return (
                      <div key={idx} className="flex items-center text-xs">
                        <span className="w-14 text-gray-600">S{week.weekNumber}</span>
                        <div className="flex-1 mx-2">
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div 
                              className={`h-2 rounded-full transition-all ${
                                !week.isAvailable ? 'bg-gray-400' :
                                weekLoadPercent < 70 ? 'bg-green-500' : 
                                weekLoadPercent < 90 ? 'bg-orange-500' : 
                                'bg-red-500'
                              }`}
                              style={{ width: `${Math.min(100, weekLoadPercent)}%` }}
                            />
                          </div>
                        </div>
                        <span className="text-right w-20 font-medium">
                          {week.isAvailable ? `${week.assigned}/${week.capacity}h` : 'Formation'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {taskWeekAnalysis && taskWeekAnalysis.length > 0 && taskWeekAnalysis.some(w => !w.present) && (
  <div className="mb-3 p-2 bg-yellow-50 border border-yellow-200 rounded">
    <div className="text-xs font-medium text-yellow-800 mb-1">
      ⚠ Tâche sur {taskWeekAnalysis.length} semaine{taskWeekAnalysis.length > 1 ? 's' : ''} :
    </div>
    <div className="space-y-1">
      {taskWeekAnalysis.map((week, idx) => (
        <div key={idx} className={`text-xs flex items-center justify-between ${
          !week.present ? 'text-red-600 font-medium' : 'text-green-600'
        }`}>
          <span>
            Semaine {week.week} ({week.dates})
            {week.isPast && ' - Passée'}
          </span>
          <span>{week.present ? '✓ Présent' : '✗ Formation'}</span>
        </div>
      ))}
    </div>
    {taskWeekAnalysis.some(w => !w.present && !w.isPast) && (
      <div className="mt-2 text-xs text-orange-700 font-medium">
        Suggestion : Décaler la tâche ou la diviser
      </div>
    )}
    {taskWeekAnalysis.some(w => !w.present && w.isPast) && (
      <div className="mt-2 text-xs text-red-700 font-medium">
        ⚠ Attention : Formation déjà passée sur cette période
      </div>
    )}
  </div>
)}
              
              {/* Proposition de répartition si étalement nécessaire */}
              {canAssign && distributionPlan.length > 1 && (
                <div className="mb-3 p-2 bg-blue-50 rounded">
                  <div className="text-xs font-medium text-blue-900 mb-1">
                    Répartition proposée sur {distributionPlan.length} semaines :
                  </div>
                  {distributionPlan.map((plan, idx) => (
                    <div key={idx} className="text-xs text-blue-700">
                      • Semaine {plan.weekNumber} : {plan.hours}h
                    </div>
                  ))}
                </div>
              )}
              
              {/* Barre de charge visuelle globale */}
              <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                <div 
                  className={`h-2 rounded-full transition-all ${
                    loadPercentage < 70 ? 'bg-green-500' : 
                    loadPercentage < 90 ? 'bg-orange-500' : 
                    'bg-red-500'
                  }`}
                  style={{ width: `${Math.min(loadPercentage, 100)}%` }}
                />
              </div>
              
              {/* Détail des projets existants */}
{adjustedCapacity.taskDetails && adjustedCapacity.taskDetails.length > 0 && (              
    <div className="text-xs text-gray-600 space-y-1">
                  {adjustedCapacity.taskDetails.slice(0, 3).map((detail, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span>• {detail.projectName}: {detail.taskName}</span>
                      <span className="font-medium">{detail.heures}h</span>
                    </div>
                  ))}
                  {adjustedCapacity.taskDetails.length > 3 && (
                    <div className="text-gray-400">
                      + {adjustedCapacity.taskDetails.length - 3} autre(s) tâche(s)
                    </div>
                  )}
                </div>
              )}
              
              {!canAssign && (
                <div className="mt-2 text-sm text-red-600 font-medium">
                  ⚠ Capacité insuffisante pour cette tâche
                </div>
              )}
            </div>
          );
        })}
      </div>
      
<div className="mt-4 flex space-x-3">
        <button
          onClick={() => {
            setSelectedTask(showAssignPopup);
            setEditTaskForm(showAssignPopup);
            setIsEditingTask(true);
            setShowAssignPopup(null);
          }}
          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center justify-center"
        >
          <Edit className="h-4 w-4 mr-2" />
          Modifier
        </button>

      <button
        onClick={() => setShowAssignPopup(null)}
        className="mt-4 w-full py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
      >
        Annuler
        </button>
      </div>
    </div>
  </div>
)}
      {/* Modal création tâche simplifiée */}
      {isCreatingTask && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg">
            <h3 className="text-xl font-semibold mb-4">Nouvelle tâche</h3>
            
            <div className="space-y-4">
              <input
                placeholder="Nom de la tâche"
                value={newTaskForm.nom}
                onChange={(e) => setNewTaskForm({...newTaskForm, nom: e.target.value})}
                className="w-full px-3 py-2 border rounded-lg"
                autoFocus
              />
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Heures estimées</label>
                  <input
                    type="number"
                    value={newTaskForm.heuresEstimees}
                    onChange={(e) => setNewTaskForm({...newTaskForm, heuresEstimees: parseInt(e.target.value) || 8})}
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
                
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Priorité</label>
                  <select
                    value={newTaskForm.priority}
                    onChange={(e) => setNewTaskForm({...newTaskForm, priority: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg"
                  >
                    <option value="basse">Basse</option>
                    <option value="normale">Normale</option>
                    <option value="haute">Haute</option>
                    <option value="urgente">Urgente</option>
                  </select>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Date début</label>
                  <input
                    type="date"
                    value={newTaskForm.dateDebut}
                    onChange={(e) => setNewTaskForm({...newTaskForm, dateDebut: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
                
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Date fin</label>
                  <input
                    type="date"
                    value={newTaskForm.dateFin}
                    onChange={(e) => setNewTaskForm({...newTaskForm, dateFin: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg"
                    min={newTaskForm.dateDebut}
                  />
                </div>
              </div>
              
              <textarea
                placeholder="Description (optionnel)"
                value={newTaskForm.description}
                onChange={(e) => setNewTaskForm({...newTaskForm, description: e.target.value})}
                className="w-full px-3 py-2 border rounded-lg"
                rows="3"
              />
            </div>
            
            <div className="flex space-x-3 mt-6">
              <button
                onClick={handleCreateTask}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg"
              >
                Créer la tâche
              </button>
              <button
                onClick={() => setIsCreatingTask(false)}
                className="px-4 py-2 border rounded-lg hover:bg-gray-50"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal détail tâche */}


{selectedTask && (
  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
    <div className="bg-white rounded-xl p-6 w-full max-w-md">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">
          {isEditingTask ? 'Modifier la tâche' : 'Détails de la tâche'}
        </h3>
        <button onClick={() => {
          setSelectedTask(null);
          setIsEditingTask(false);
        }}>
          <X className="h-5 w-5" />
        </button>
      </div>
      
      <div className="space-y-3">
        {isEditingTask ? (
          // Mode édition
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nom de la tâche</label>
              <input
                value={editTaskForm.nom || ''}
                onChange={(e) => setEditTaskForm({...editTaskForm, nom: e.target.value})}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Heures estimées</label>
              <input
                type="number"
                value={editTaskForm.heuresEstimees || 8}
                onChange={(e) => setEditTaskForm({...editTaskForm, heuresEstimees: parseInt(e.target.value) || 8})}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Employé assigné</label>
              <select
                value={editTaskForm.employeeId || ''}
                onChange={(e) => setEditTaskForm({...editTaskForm, employeeId: e.target.value})}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Non assigné</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.prenom} {emp.nom}
                  </option>
                ))}
              </select>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date début</label>
                <input
                  type="date"
                  value={editTaskForm.dateDebut || ''}
                  onChange={(e) => setEditTaskForm({...editTaskForm, dateDebut: e.target.value})}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date fin</label>
                <input
                  type="date"
                  value={editTaskForm.dateFin || ''}
                  onChange={(e) => setEditTaskForm({...editTaskForm, dateFin: e.target.value})}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Priorité</label>
              <select
                value={editTaskForm.priority || 'normale'}
                onChange={(e) => setEditTaskForm({...editTaskForm, priority: e.target.value})}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="basse">Basse</option>
                <option value="normale">Normale</option>
                <option value="haute">Haute</option>
                <option value="urgente">Urgente</option>
              </select>
            </div>
          </>
        ) : (
          // Mode lecture seule - AVEC VÉRIFICATIONS
          <>
            <div>
              <label className="text-sm text-gray-500">Nom</label>
              <p className="font-medium">{selectedTask.nom || 'Sans nom'}</p>
            </div>
            
            <div>
              <label className="text-sm text-gray-500">Heures estimées</label>
              <p>{selectedTask.heuresEstimees || 8}h</p>
            </div>
            
            <div>
              <label className="text-sm text-gray-500">Assigné à</label>
              <p>
                {selectedTask.employeeId ? 
                  (() => {
                    const emp = employees.find(e => e.id === selectedTask.employeeId);
                    return emp ? `${emp.prenom} ${emp.nom}` : 'Employé inconnu';
                  })()
                  : 'Non assigné'
                }
              </p>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm text-gray-500">Date début</label>
                <p>
                  {selectedTask.dateDebut ? 
                    (() => {
                      try {
                        const date = new Date(selectedTask.dateDebut);
                        return isNaN(date.getTime()) ? 'Date invalide' : date.toLocaleDateString('fr-FR');
                      } catch {
                        return selectedTask.dateDebut;
                      }
                    })()
                    : 'Non définie'
                  }
                </p>
              </div>
              {selectedTask.dateFin && (
                <div>
                  <label className="text-sm text-gray-500">Date fin</label>
                  <p>
                    {(() => {
                      try {
                        const date = new Date(selectedTask.dateFin);
                        return isNaN(date.getTime()) ? 'Date invalide' : date.toLocaleDateString('fr-FR');
                      } catch {
                        return selectedTask.dateFin;
                      }
                    })()}
                  </p>
                </div>
              )}
            </div>
            
            <div>
              <label className="text-sm text-gray-500">Priorité</label>
              <p className="capitalize">{selectedTask.priority || 'normale'}</p>
            </div>
            
            {selectedTask.statut === 'termine' && (
              <div className="bg-green-50 border border-green-200 rounded p-3">
                <div className="flex items-center space-x-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <span className="text-green-800 font-medium">Tâche terminée</span>
                </div>
              </div>
            )}
          </>
        )}
      </div>
      
      <div className="mt-6 flex space-x-3">
        {isEditingTask ? (
          // Boutons mode édition
          <>
            <button
              onClick={handleUpdateTask}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg"
            >
              <Save className="h-4 w-4 inline mr-2" />
              Enregistrer
            </button>
            <button
              onClick={() => setIsEditingTask(false)}
              className="px-4 py-2 border rounded-lg hover:bg-gray-50"
            >
              Annuler
            </button>
          </>
        ) : (
          // Boutons mode lecture
          <>
            <button
              onClick={() => {
                setEditTaskForm(selectedTask);
                setIsEditingTask(true);
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg"
            >
              <Edit className="h-4 w-4 inline mr-2" />
              Modifier
            </button>
            
            {selectedTask.statut !== 'termine' && selectedTask.employeeId && (
              <button
                onClick={() => {
                  markTaskAsComplete(selectedTask.id);
                  setSelectedTask(null);
                }}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg"
              >
                <CheckCircle className="h-4 w-4 inline mr-2" />
                Terminer
              </button>
            )}
            
            <button
              onClick={() => {
                if (window.confirm('Êtes-vous sûr de vouloir supprimer cette tâche ?')) {
                  deleteTask(selectedTask.id);
                  setSelectedTask(null);
                }
              }}
              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg"
            >
              <X className="h-4 w-4 inline mr-2" />
              Supprimer
            </button>
          </>
        )}
      </div>
      
      
   

    </div>
  </div>
)}
    </div>
  );
};

  // Détail de projet amélioré
  const ProjectDetail = ({ project, onBack }) => {
  const [activeTab, setActiveTab] = useState('overview');
  const [projectTasks, setProjectTasks] = useState([]);
  const [ganttTasks, setGanttTasks] = useState([]); // Tâches du Gantt (subtasks)
  const [materials, setMaterials] = useState([]);
  const [syncedProject, setSyncedProject] = useState(project); // État local pour le projet synchronisé
  const [isAddingMaterial, setIsAddingMaterial] = useState(false);
  const [materialForm, setMaterialForm] = useState({
    nom: '', description: '', quantite: 1, prixUnitaire: 0, fournisseur: '', dateCommande: '', statut: 'a_commander'
  });
  const [showCSVImport, setShowCSVImport] = useState(false);
  const [isLoadingSheetMaterials, setIsLoadingSheetMaterials] = useState(false);
  const [materialSubTab, setMaterialSubTab] = useState('needs');
  const [materialNeeds, setMaterialNeeds] = useState([]);
  const [isAddingNeed, setIsAddingNeed] = useState(false);
  const [needForm, setNeedForm] = useState({ descriptif: '', marque: '', reference: '', fournisseur: '', quantite: '', lien: '' });
  const [editingNeedCell, setEditingNeedCell] = useState(null); // { id, field }
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [selectedNeedIds, setSelectedNeedIds] = useState([]);
  const [isSendingOrder, setIsSendingOrder] = useState(false);
  const [showExcelImport, setShowExcelImport] = useState(false);
  const [excelSheets, setExcelSheets] = useState([]);
  const [selectedSheets, setSelectedSheets] = useState([]);
  const [excelWorkbook, setExcelWorkbook] = useState(null);
  const [excelPreview, setExcelPreview] = useState([]);
  const [isDraggingExcel, setIsDraggingExcel] = useState(false);
  const [expandedEmployees, setExpandedEmployees] = useState({}); // État pour les menus déroulants des techniciens
  const [validatedTasks, setValidatedTasks] = useState([]); // Tâches validées pour ce projet

  // Fonction pour importer le matériel depuis Google Sheet
  const fetchMaterialsFromGoogleSheet = async () => {
    setIsLoadingSheetMaterials(true);
    try {
      const SHEET_ID = '1VljV3QpX40Y3k2qg8pr0xd-BlbvlSyGowq0kC-dXutY';
      const GID_2025 = '1279249286';
      const GID_2026 = '1781879776';

      // Extraire le numéro du BI (ex: BI02507 -> 2507, BI-2024-001 -> 2024001)
      const fullRef = project.biReference || project.reference || '';
      const biNumber = fullRef.replace(/\D/g, ''); // Garder que les chiffres
      if (!biNumber) {
        alert('Ce projet n\'a pas de référence BI');
        setIsLoadingSheetMaterials(false);
        return;
      }
      console.log('Recherche matériel pour BI:', fullRef, '-> numéro:', biNumber);

      // Fonction pour parser une ligne CSV
      const parseCSVLine = (line) => {
        const result = [];
        let current = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const char = line[i];
          if (char === '"') {
            inQuotes = !inQuotes;
          } else if (char === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
          } else {
            current += char;
          }
        }
        result.push(current.trim());
        return result;
      };

      // Fonction pour nettoyer un nombre
      const cleanNumber = (value) => {
        if (!value) return 0;
        const cleaned = value.replace(/[^\d.,\-]/g, '').replace(',', '.');
        return parseFloat(cleaned) || 0;
      };

      // Récupérer les données des deux sheets
      const allMaterials = [];
      const processedOrderNumbers = new Set(); // Pour tracker les frais de livraison

      for (const gid of [GID_2025, GID_2026]) {
        const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${gid}`;
        const response = await fetch(url);
        if (!response.ok) continue;

        const csvText = await response.text();
        const lines = csvText.split('\n').filter(line => line.trim());

        // Ignorer l'en-tête
        for (let i = 1; i < lines.length; i++) {
          const columns = parseCSVLine(lines[i]);
          const rowBI = columns[0]?.replace(/^"|"$/g, '').trim();
          const rowBINumber = rowBI.replace(/\D/g, ''); // Extraire que les chiffres du sheet

          // Vérifier si c'est le bon BI (comparer les numéros)
          // Gérer le cas où BI02507 dans l'app = 2507 dans le sheet (enlever le 0 initial)
          const biNumberClean = biNumber.replace(/^0+/, ''); // Enlever les zéros en début
          const rowBIClean = rowBINumber.replace(/^0+/, '');
          if (!rowBINumber || (rowBIClean !== biNumberClean && rowBINumber !== biNumber)) continue;

          const orderNumber = columns[7]?.replace(/^"|"$/g, '').trim(); // Numéro de commande
          const deliveryCost = cleanNumber(columns[10]); // Prix livraison

          // Ajouter les frais de livraison seulement une fois par commande
          let deliveryToAdd = 0;
          if (orderNumber && !processedOrderNumbers.has(orderNumber)) {
            processedOrderNumbers.add(orderNumber);
            deliveryToAdd = deliveryCost;
          }

          const material = {
            id: `sheet_${Date.now()}_${i}_${gid}`,
            nom: columns[3]?.replace(/^"|"$/g, '').trim() || 'Sans nom', // Colonne D - Descriptif
            referenceProduit: columns[6]?.replace(/^"|"$/g, '').trim() || '', // Colonne G - Référence produit
            fournisseur: columns[4]?.replace(/^"|"$/g, '').trim() || '', // Colonne E - Fournisseur
            reference: columns[5]?.replace(/^"|"$/g, '').trim() || '', // Colonne F - Référence fournisseur
            description: columns[2]?.replace(/^"|"$/g, '').trim() || '', // Colonne C - Utilisation de la pièce
            quantite: parseInt(columns[8]?.replace(/^"|"$/g, '').trim()) || 1, // Quantité
            prixUnitaire: cleanNumber(columns[9]), // Prix unitaire HT
            prixLivraison: deliveryToAdd,
            total: cleanNumber(columns[11]) + deliveryToAdd, // Prix total HT + livraison si première de la commande
            numeroCommande: orderNumber,
            dateLivraisonEstimee: columns[13]?.replace(/^"|"$/g, '').trim() || '', // Délai estimé
            dateLivraisonRetardee: columns[14]?.replace(/^"|"$/g, '').trim() || '', // Délai retardé
            etatCommande: columns[17]?.replace(/^"|"$/g, '').trim() || '', // État de la commande
            statut: getStatutFromEtat(columns[17]?.replace(/^"|"$/g, '').trim()),
            dateCreation: new Date().toISOString(),
            fromGoogleSheet: true
          };

          allMaterials.push(material);
        }
      }

      if (allMaterials.length === 0) {
        alert(`Aucun matériel trouvé pour le BI ${fullRef}`);
      } else {
        // Créer une clé unique pour chaque matériel (numéro commande + nom + ref)
        const createKey = (m) => `${m.numeroCommande || ''}_${m.nom || ''}_${m.reference || ''}`.toLowerCase();

        // Garder les matériaux manuels (pas importés du sheet)
        const manualMaterials = materials.filter(m => !m.fromGoogleSheet);

        // Compter les mises à jour vs nouveaux
        const existingSheetKeys = materials.filter(m => m.fromGoogleSheet).map(m => createKey(m));
        const newCount = allMaterials.filter(m => !existingSheetKeys.includes(createKey(m))).length;
        const updateCount = allMaterials.length - newCount;

        // Remplacer tous les matériaux du sheet par les nouveaux
        const mergedMaterials = [...manualMaterials, ...allMaterials];
        saveMaterials(mergedMaterials);

        if (updateCount > 0 && newCount > 0) {
          alert(`${newCount} article(s) ajouté(s), ${updateCount} mis à jour`);
        } else if (updateCount > 0) {
          alert(`${updateCount} article(s) mis à jour`);
        } else {
          alert(`${newCount} article(s) importé(s)`);
        }
      }
    } catch (error) {
      console.error('Erreur import Google Sheet:', error);
      alert('Erreur lors de l\'import depuis Google Sheet');
    }
    setIsLoadingSheetMaterials(false);
  };

  // Convertir l'état de commande en statut
  const getStatutFromEtat = (etat) => {
    if (!etat) return 'a_commander';
    const lower = etat.toLowerCase().trim();
    if (lower.includes('livré') || lower.includes('reçu') || lower.includes('réceptionné')) return 'livre';
    if (lower.includes('réalisé') || lower.includes('realise') || lower.includes('terminé')) return 'realise';
    if (lower.includes('en attente') || lower.includes('attente')) return 'en_attente';
    if (lower.includes('command') || lower.includes('envoy') || lower.includes('en cours')) return 'commande';
    return 'a_commander';
  };

  useEffect(() => {
    // Synchroniser UNIQUEMENT ce projet avec Firebase
    loadData('bis', (bisFirebase) => {
      if (bisFirebase) {
        const bisData = Array.isArray(bisFirebase) ? bisFirebase : Object.values(bisFirebase);
        const currentBI = bisData.find(bi => bi.id === project.biId);
        
        if (currentBI) {
          // Mettre à jour uniquement les données de CE projet
          setSyncedProject({
            ...project,
            budget: currentBI.budget || '0',
            tempsAlloue: currentBI.tempsAlloue || '0',
            prixMateriel: currentBI.prixMateriel || '0',
            description: currentBI.description || '',
            statut: currentBI.statut || 'planifie'
          });
        }
      }
    });

    // Charger les tâches et matériaux
    const savedTasks = localStorage.getItem('seram_tasks');
    const savedMaterials = localStorage.getItem(`seram_materials_${project.id}`);
    const savedGanttTasks = localStorage.getItem(`seram_subtasks_proj-${project.biId}`);

    if (savedTasks) {
      const allTasks = JSON.parse(savedTasks);
      const relatedTasks = allTasks.filter(task => task.biId === project.biId);
      setProjectTasks(relatedTasks);
      // Filtrer les tâches validées pour ce projet (pour le rapport d'heures)
      const validated = allTasks.filter(task =>
        (task.biId === project.biId || task.biReference === project.biReference) &&
        task.validated === true
      );
      setValidatedTasks(validated);
    }

    if (savedMaterials) {
      setMaterials(JSON.parse(savedMaterials));
    }

    const savedNeeds = localStorage.getItem(`seram_materialNeeds_${project.id}`);
    if (savedNeeds) {
      setMaterialNeeds(JSON.parse(savedNeeds));
    }

    // Charger materials et materialNeeds depuis Firebase (synchro entre PC)
    loadData(`materials/${project.id}`, (firebaseData) => {
      if (firebaseData) {
        const arr = Array.isArray(firebaseData) ? firebaseData : Object.values(firebaseData);
        setMaterials(arr);
        localStorage.setItem(`seram_materials_${project.id}`, JSON.stringify(arr));
      }
    });
    loadData(`materialNeeds/${project.id}`, (firebaseData) => {
      if (firebaseData) {
        const arr = Array.isArray(firebaseData) ? firebaseData : Object.values(firebaseData);
        setMaterialNeeds(arr);
        localStorage.setItem(`seram_materialNeeds_${project.id}`, JSON.stringify(arr));
      }
    });

    // Charger les tâches du Gantt (subtasks)
    if (savedGanttTasks) {
      try {
        setGanttTasks(JSON.parse(savedGanttTasks));
      } catch (e) {
        setGanttTasks([]);
      }
    } else {
      setGanttTasks([]);
    }
  }, [project.biId, project.id, project.biReference]);

const saveMaterials = (updatedMaterials) => {
  setMaterials(updatedMaterials);
  // Ajouter Firebase
  saveData(`materials/${project.id}`, updatedMaterials);
  localStorage.setItem(`seram_materials_${project.id}`, JSON.stringify(updatedMaterials));
};

const saveMaterialNeeds = (updatedNeeds) => {
  setMaterialNeeds(updatedNeeds);
  saveData(`materialNeeds/${project.id}`, updatedNeeds);
  localStorage.setItem(`seram_materialNeeds_${project.id}`, JSON.stringify(updatedNeeds));
};

const handleSaveNeed = () => {
  const newNeed = {
    ...needForm,
    id: Date.now().toString(),
    dateCreation: new Date().toISOString()
  };
  saveMaterialNeeds([...materialNeeds, newNeed]);
  setNeedForm({ descriptif: '', marque: '', reference: '', fournisseur: '', quantite: '', lien: '' });
  setIsAddingNeed(false);
};

const updateNeedField = (needId, field, value) => {
  const updated = materialNeeds.map(n => n.id === needId ? { ...n, [field]: value } : n);
  saveMaterialNeeds(updated);
};

const handleSendOrder = async () => {
  if (selectedNeedIds.length === 0) return;
  setIsSendingOrder(true);
  try {
    const selectedItems = materialNeeds.filter(n => selectedNeedIds.includes(n.id));
    const userName = currentUser?.name || currentUser?.prenom || 'Utilisateur';
    const projectRef = project.biReference || project.title || '';
    const date = new Date().toLocaleDateString('fr-FR');

    // Format texte lisible
    const lines = selectedItems.map((item, i) => {
      const parts = [];
      parts.push(`${i + 1}. ${item.descriptif || 'Sans descriptif'}`);
      if (item.marque) parts.push(`   Marque : ${item.marque}`);
      if (item.reference) parts.push(`   Référence : ${item.reference}`);
      if (item.fournisseur) parts.push(`   Fournisseur : ${item.fournisseur}`);
      if (item.quantite) parts.push(`   Quantité : ${item.quantite}`);
      if (item.lien) parts.push(`   Lien : ${item.lien}`);
      return parts.join('\n');
    }).join('\n\n');

    const messageText = `Demande de commande - Projet ${projectRef}\n\nDemandé par : ${userName}\nDate : ${date}\nNombre d'articles : ${selectedItems.length}\n\n${'─'.repeat(40)}\n\n${lines}\n\n${'─'.repeat(40)}\n\nMerci de traiter cette demande.`;

    await emailjs.send('service_mw8onhs', 'template_2l9t4sb', {
      to_email: 'commandeseram@gmail.com',
      from_name: userName,
      subject: `Demande de commande - Projet ${projectRef} - ${userName}`,
      message: messageText
    }, 'qjIi1bqzPr--oapvs');

    // Update status
    const updated = materialNeeds.map(n =>
      selectedNeedIds.includes(n.id) ? { ...n, statut: 'demande_en_cours' } : n
    );
    saveMaterialNeeds(updated);
    setShowOrderModal(false);
    setSelectedNeedIds([]);
    alert(`Commande envoyée (${selectedItems.length} article(s))`);
  } catch (error) {
    console.error('Erreur envoi commande:', error);
    alert('Erreur lors de l\'envoi de la commande');
  }
  setIsSendingOrder(false);
};

const handleExcelFile = (file) => {
  const reader = new FileReader();
  reader.onload = (e) => {
    const data = new Uint8Array(e.target.result);
    const wb = XLSX.read(data, { type: 'array' });
    setExcelWorkbook(wb);
    setExcelSheets(wb.SheetNames);
    setSelectedSheets([...wb.SheetNames]);
    // Preview first sheet
    previewSheet(wb, wb.SheetNames[0]);
    setShowExcelImport(true);
  };
  reader.readAsArrayBuffer(file);
};

const previewSheet = (wb, sheetName) => {
  const ws = wb.Sheets[sheetName];
  const json = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  const dataRows = json.slice(4).filter(row => row.some(cell => cell !== ''));
  const preview = dataRows.slice(0, 10);
  preview._sheetName = sheetName;
  setExcelPreview(preview);
};

const handleExcelImport = () => {
  if (!excelWorkbook || selectedSheets.length === 0) return;

  // Collect rows from all selected sheets
  const imported = [];
  selectedSheets.forEach(sheetName => {
    const ws = excelWorkbook.Sheets[sheetName];
    if (!ws) return;
    const json = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
    const dataRows = json.slice(4).filter(row => row.some(cell => cell !== ''));
    dataRows.forEach(row => {
      const item = {
        quantite: String(row[1] || '').trim(),
        descriptif: String(row[2] || '').trim(),
        reference: String(row[3] || '').trim(),
        marque: String(row[4] || '').trim(),
        fournisseur: String(row[6] || '').trim(),
      };
      if (item.descriptif || item.reference || item.marque || item.fournisseur || item.quantite) {
        imported.push(item);
      }
    });
  });

  // Merge with existing: match by reference+descriptif
  let updated = [...materialNeeds];
  let addedCount = 0;
  let updatedCount = 0;

  imported.forEach(item => {
    const matchKey = (n) => `${(n.reference || '').toLowerCase().trim()}_${(n.descriptif || '').toLowerCase().trim()}`;
    const existingIdx = updated.findIndex(n => matchKey(n) === matchKey(item));

    if (existingIdx !== -1) {
      // Update: add quantities
      const existing = updated[existingIdx];
      const existQty = parseInt(existing.quantite) || 0;
      const newQty = parseInt(item.quantite) || 0;
      updated[existingIdx] = { ...existing, quantite: String(existQty + newQty) };
      updatedCount++;
    } else {
      updated.push({ ...item, id: `excel_${Date.now()}_${Math.random().toString(36).slice(2)}`, dateCreation: new Date().toISOString() });
      addedCount++;
    }
  });

  saveMaterialNeeds(updated);
  setShowExcelImport(false);
  setExcelWorkbook(null);
  setExcelSheets([]);
  setSelectedSheets([]);
  setExcelPreview([]);

  const parts = [];
  if (addedCount > 0) parts.push(`${addedCount} ajouté(s)`);
  if (updatedCount > 0) parts.push(`${updatedCount} mis à jour (quantités ajoutées)`);
  alert(parts.length > 0 ? parts.join(', ') : 'Aucun article à importer');
};

    const handleSaveMaterial = () => {
      if (!materialForm.nom.trim()) {
        alert('Le nom du matériel est requis');
        return;
      }

      const newMaterial = {
        ...materialForm,
        id: Date.now().toString(),
        total: parseFloat(materialForm.quantite) * parseFloat(materialForm.prixUnitaire),
        dateCreation: new Date().toISOString()
      };

      saveMaterials([...materials, newMaterial]);
      setMaterialForm({
        nom: '', description: '', quantite: 1, prixUnitaire: 0, fournisseur: '', dateCommande: '', statut: 'a_commander'
      });
      setIsAddingMaterial(false);
    };

    const handleCSVImport = (importedMaterials) => {
  const updatedMaterials = [...materials, ...importedMaterials];
  saveMaterials(updatedMaterials);
  alert(`${importedMaterials.length} articles importés avec succès !`);
};

    const getTotalMaterialCost = () => {
      return materials.reduce((sum, material) => sum + (material.total || 0), 0);
    };

    const getBudgetRemaining = () => {
      const budget = parseFloat(project.prixMateriel || 0);
      const materialCost = getTotalMaterialCost();
      return budget - materialCost;
    };

    // Calcul du temps passé (heures validées)
    const getTimeSpent = () => {
      return validatedTasks.reduce((sum, task) => {
        if (task.pointageDebut && task.pointageFin) {
          const start = new Date(`2000-01-01T${task.pointageDebut}:00`);
          const end = new Date(`2000-01-01T${task.pointageFin}:00`);
          const hours = (end - start) / (1000 * 60 * 60);
          const pauseHours = (task.pauseReelle || 0) / 60;
          return sum + Math.max(0, hours - pauseHours);
        }
        return sum + calculateEffectiveHours(task.startTime, task.endTime, task.breakTime || 0);
      }, 0);
    };

    // Calcul du temps restant
    const getTimeRemaining = () => {
      const tempsAlloue = parseFloat(syncedProject.tempsAlloue || 0);
      return tempsAlloue - getTimeSpent();
    };

    // Nombre de tâches dans le Gantt (subtasks)
    const getGanttTasksCount = () => {
      return ganttTasks.length;
    };

    // Nombre de tâches terminées dans le Gantt
    const getGanttCompletedCount = () => {
      return ganttTasks.filter(task => task.statut === 'termine').length;
    };

    const getMaterialStatusColor = (statut) => {
      switch (statut) {
        case 'a_commander': return 'bg-orange-100 text-orange-800 border-orange-200';
        case 'commande': return 'bg-blue-100 text-blue-800 border-blue-200';
        case 'en_attente': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
        case 'livre': return 'bg-green-100 text-green-800 border-green-200';
        case 'realise': return 'bg-purple-100 text-purple-800 border-purple-200';
        case 'recu': return 'bg-green-100 text-green-800 border-green-200';
        case 'utilise': return 'bg-purple-100 text-purple-800 border-purple-200';
        default: return 'bg-gray-100 text-gray-800 border-gray-200';
      }
    };

    const getMaterialStatusLabel = (statut, etatCommande) => {
      if (etatCommande) return etatCommande;
      switch (statut) {
        case 'a_commander': return 'À commander';
        case 'commande': return 'Commandé';
        case 'en_attente': return 'En attente';
        case 'livre': return 'Livré';
        case 'realise': return 'Réalisé';
        case 'recu': return 'Reçu';
        case 'utilise': return 'Utilisé';
        default: return 'Inconnu';
      }
    };

    const tabs = [
      { id: 'overview', name: 'Vue d\'ensemble', icon: ClipboardList },
      { id: 'planning', name: 'Planning', icon: Calendar },
      { id: 'material', name: 'Matériel', icon: Settings },
      { id: 'resources-time', name: 'Ressources & Temps', icon: Users }  // Onglet unifié
];
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <button
              onClick={onBack}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowRight className="h-5 w-5 rotate-180" />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{project.biReference}</h1>
              <p className="text-gray-600">{project.client}</p>
              <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border mt-1 ${getStatusColor(project.statut || 'planifie')}`}>
                {project.statut ? project.statut.replace('_', ' ').toUpperCase() : 'PLANIFIÉ'}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200">
          <div className="border-b border-gray-200">
            <nav className="flex space-x-8 px-6">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 transition-colors ${
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <tab.icon className="h-4 w-4" />
                  <span>{tab.name}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="p-6">
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {/* Section Budget */}
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-3 flex items-center">
                    <span className="mr-2">💰</span> Budget
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                    <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
                      <p className="text-sm text-gray-600 mb-1">Budget estimé</p>
                      <p className="text-xl font-semibold text-blue-700">
                        {syncedProject.budget ? `${parseFloat(syncedProject.budget).toLocaleString()}€` : 'Non défini'}
                      </p>
                    </div>
                    <div className="bg-orange-50 p-4 rounded-lg border border-orange-100">
                      <p className="text-sm text-gray-600 mb-1">Coût matériel</p>
                      <p className="text-xl font-semibold text-orange-700">
                        {getTotalMaterialCost().toLocaleString()}€
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        Budget mat.: {parseFloat(syncedProject.prixMateriel || 0).toLocaleString()}€
                      </p>
                    </div>
                    <div className={`p-4 rounded-lg border ${getBudgetRemaining() >= 0 ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                      <p className="text-sm text-gray-600 mb-1">Restant matériel</p>
                      <p className={`text-xl font-semibold ${getBudgetRemaining() >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                        {getBudgetRemaining().toLocaleString()}€
                      </p>
                    </div>
                    {(() => {
                      const budgetTotal = parseFloat(syncedProject.budget || 0);
                      const depense = getTotalMaterialCost();
                      const restant = budgetTotal - depense;
                      return (
                        <div className={`p-4 rounded-lg border ${restant >= 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
                          <p className="text-sm text-gray-600 mb-1">Budget restant</p>
                          <p className={`text-xl font-semibold ${restant >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                            {restant.toLocaleString()}€
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            Dépensé: {depense.toLocaleString()}€
                          </p>
                        </div>
                      );
                    })()}
                    <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                      <p className="text-sm text-gray-600 mb-1">Avancement</p>
                      <p className="text-xl font-semibold text-gray-700">{project.pourcentageAvancement || 0}%</p>
                      <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full"
                          style={{ width: `${Math.min(100, project.pourcentageAvancement || 0)}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Section Temps */}
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-3 flex items-center">
                    <span className="mr-2">⏱️</span> Temps
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
                      <p className="text-sm text-gray-600 mb-1">Temps alloué</p>
                      <p className="text-xl font-semibold text-blue-700">
                        {syncedProject.tempsAlloue ? `${parseFloat(syncedProject.tempsAlloue).toFixed(1)}h` : 'Non défini'}
                      </p>
                    </div>
                    <div className="bg-purple-50 p-4 rounded-lg border border-purple-100">
                      <p className="text-sm text-gray-600 mb-1">Temps passé</p>
                      <p className="text-xl font-semibold text-purple-700">
                        {getTimeSpent().toFixed(1)}h
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {validatedTasks.length} tâche(s) validée(s)
                      </p>
                    </div>
                    <div className={`p-4 rounded-lg border ${getTimeRemaining() >= 0 ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                      <p className="text-sm text-gray-600 mb-1">Temps restant</p>
                      <p className={`text-xl font-semibold ${getTimeRemaining() >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                        {getTimeRemaining().toFixed(1)}h
                      </p>
                      {getTimeRemaining() < 0 && (
                        <p className="text-xs text-red-600 mt-1">Dépassement!</p>
                      )}
                    </div>
                    <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-100">
                      <p className="text-sm text-gray-600 mb-1">Tâches Gantt</p>
                      <p className="text-xl font-semibold text-indigo-700">{getGanttTasksCount()}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {getGanttCompletedCount()}/{getGanttTasksCount()} terminée(s)
                      </p>
                    </div>
                  </div>
                  {/* Barre de progression temps */}
                  {syncedProject.tempsAlloue && parseFloat(syncedProject.tempsAlloue) > 0 && (
                    <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                      <div className="flex justify-between text-sm text-gray-600 mb-1">
                        <span>Utilisation du temps</span>
                        <span>{Math.round((getTimeSpent() / parseFloat(syncedProject.tempsAlloue)) * 100)}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-3">
                        <div
                          className={`h-3 rounded-full ${
                            (getTimeSpent() / parseFloat(syncedProject.tempsAlloue)) > 1
                              ? 'bg-red-500'
                              : (getTimeSpent() / parseFloat(syncedProject.tempsAlloue)) > 0.8
                                ? 'bg-orange-500'
                                : 'bg-green-500'
                          }`}
                          style={{ width: `${Math.min(100, (getTimeSpent() / parseFloat(syncedProject.tempsAlloue)) * 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Description */}
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Description</h3>
                  <p className="text-gray-700 bg-gray-50 p-3 rounded-lg">{project.description || 'Aucune description disponible'}</p>
                </div>
              </div>
            )}
{activeTab === 'material' && (
  <div className="space-y-6">
    {/* Sous-onglets */}
    <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg w-fit">
      <button
        onClick={() => setMaterialSubTab('needs')}
        className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${materialSubTab === 'needs' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
      >
        Liste des besoins ({materialNeeds.length})
      </button>
      <button
        onClick={() => setMaterialSubTab('orders')}
        className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${materialSubTab === 'orders' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
      >
        Commandes ({materials.length})
      </button>
    </div>

    {/* === SOUS-ONGLET : Liste des besoins === */}
    {materialSubTab === 'needs' && (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Liste des besoins matériel</h3>
          <div className="flex gap-2">
            <label
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span>Importer Excel</span>
              <input type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => { if (e.target.files[0]) handleExcelFile(e.target.files[0]); e.target.value = ''; }} />
            </label>
            <button
              onClick={() => {
                const available = materialNeeds.filter(n => n.statut !== 'demande_en_cours');
                setSelectedNeedIds(available.map(n => n.id));
                setShowOrderModal(true);
              }}
              disabled={materialNeeds.filter(n => n.statut !== 'demande_en_cours').length === 0}
              className="bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>Envoyer commande</span>
            </button>
          </div>
        </div>

        {/* Modal envoi commande */}
        {showOrderModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full mx-4 max-h-[80vh] overflow-auto">
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Envoyer une demande de commande</h3>
                  <button onClick={() => { setShowOrderModal(false); setSelectedNeedIds([]); }} className="text-gray-400 hover:text-gray-600">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <p className="text-sm text-gray-600 mb-4">Sélectionnez les articles à envoyer à <strong>commandeseram@gmail.com</strong></p>

                {/* Tout sélectionner */}
                <label className="flex items-center gap-2 mb-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedNeedIds.length === materialNeeds.filter(n => n.statut !== 'demande_en_cours').length && selectedNeedIds.length > 0}
                    onChange={(e) => {
                      if (e.target.checked) setSelectedNeedIds(materialNeeds.filter(n => n.statut !== 'demande_en_cours').map(n => n.id));
                      else setSelectedNeedIds([]);
                    }}
                    className="rounded border-gray-300 text-orange-600"
                  />
                  <span className="text-sm font-medium text-gray-700">Tout sélectionner</span>
                </label>

                {/* Liste des articles */}
                <div className="border rounded-lg divide-y divide-gray-200 mb-4 max-h-[40vh] overflow-auto">
                  {materialNeeds.filter(n => n.statut !== 'demande_en_cours').map(need => (
                    <label key={need.id} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedNeedIds.includes(need.id)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedNeedIds([...selectedNeedIds, need.id]);
                          else setSelectedNeedIds(selectedNeedIds.filter(id => id !== need.id));
                        }}
                        className="rounded border-gray-300 text-orange-600"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{need.descriptif || need.reference || 'Sans nom'}</p>
                        <p className="text-xs text-gray-500">
                          {[need.marque, need.fournisseur, need.quantite ? `Qté: ${need.quantite}` : null].filter(Boolean).join(' • ')}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>

                <div className="flex justify-between items-center">
                  <p className="text-sm text-gray-600">{selectedNeedIds.length} article(s) sélectionné(s)</p>
                  <div className="flex gap-3">
                    <button onClick={() => { setShowOrderModal(false); setSelectedNeedIds([]); }} className="px-4 py-2 border rounded-lg hover:bg-gray-50">Annuler</button>
                    <button
                      onClick={handleSendOrder}
                      disabled={selectedNeedIds.length === 0 || isSendingOrder}
                      className="bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 disabled:opacity-50"
                    >
                      {isSendingOrder ? <Clock className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      <span>{isSendingOrder ? 'Envoi...' : 'Envoyer'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal import Excel */}
        {showExcelImport && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full mx-4 max-h-[80vh] overflow-auto">
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Importer depuis Excel</h3>
                  <button onClick={() => { setShowExcelImport(false); setExcelWorkbook(null); setExcelSheets([]); setSelectedSheets([]); setExcelPreview([]); }} className="text-gray-400 hover:text-gray-600">
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Sélection des feuilles */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Feuilles à importer</label>
                  <div className="flex flex-wrap gap-2">
                    {excelSheets.map(name => (
                      <div key={name}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors ${selectedSheets.includes(name) ? 'border-blue-400' : 'border-gray-200'} ${excelPreview._sheetName === name ? 'bg-blue-50 ring-2 ring-blue-300' : 'bg-white hover:bg-gray-50'}`}
                      >
                        <input
                          type="checkbox"
                          checked={selectedSheets.includes(name)}
                          onChange={(e) => {
                            e.stopPropagation();
                            if (e.target.checked) setSelectedSheets([...selectedSheets, name]);
                            else setSelectedSheets(selectedSheets.filter(s => s !== name));
                          }}
                          className="rounded border-gray-300 text-blue-600 cursor-pointer"
                        />
                        <span
                          className="text-sm font-medium cursor-pointer select-none"
                          onClick={() => { const ws = excelWorkbook.Sheets[name]; const json = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' }); const rows = json.slice(4).filter(r => r.some(c => c !== '')).slice(0, 10); rows._sheetName = name; setExcelPreview(rows); }}
                        >{name}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{selectedSheets.length} feuille(s) sélectionnée(s) - cliquez sur une feuille pour prévisualiser</p>
                </div>

                {/* Aperçu */}
                {excelPreview.length > 0 && (
                  <div className="mb-4">
                    <p className="text-sm text-gray-600 mb-2">Aperçu (10 premières lignes, import depuis ligne 5) :</p>
                    <div className="overflow-x-auto border rounded-lg">
                      <table className="min-w-full divide-y divide-gray-200 text-xs">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-3 py-2 text-left font-medium text-gray-500">Qté</th>
                            <th className="px-3 py-2 text-left font-medium text-gray-500">Description</th>
                            <th className="px-3 py-2 text-left font-medium text-gray-500">Référence</th>
                            <th className="px-3 py-2 text-left font-medium text-gray-500">Fabricant</th>
                            <th className="px-3 py-2 text-left font-medium text-gray-500">Fournisseur</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {excelPreview.map((row, idx) => (
                            <tr key={idx} className="hover:bg-gray-50">
                              <td className="px-3 py-1.5 text-gray-900">{row[1]}</td>
                              <td className="px-3 py-1.5 text-gray-900">{row[2]}</td>
                              <td className="px-3 py-1.5 text-gray-900 font-mono">{row[3]}</td>
                              <td className="px-3 py-1.5 text-gray-900">{row[4]}</td>
                              <td className="px-3 py-1.5 text-gray-900">{row[6]}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-3">
                  <button onClick={() => { setShowExcelImport(false); setExcelWorkbook(null); setExcelSheets([]); setSelectedSheets([]); setExcelPreview([]); }} className="px-4 py-2 border rounded-lg hover:bg-gray-50">Annuler</button>
                  <button onClick={handleExcelImport} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2">
                    <Download className="h-4 w-4" />
                    <span>Importer</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tableau des besoins */}
        <div
          className={`bg-white border-2 rounded-lg overflow-hidden transition-colors ${isDraggingExcel ? 'border-blue-400 bg-blue-50' : 'border-gray-200'}`}
          onDragOver={(e) => { e.preventDefault(); setIsDraggingExcel(true); }}
          onDragLeave={() => setIsDraggingExcel(false)}
          onDrop={(e) => { e.preventDefault(); setIsDraggingExcel(false); const file = e.dataTransfer.files[0]; if (file && (file.name.endsWith('.xlsx') || file.name.endsWith('.xls'))) handleExcelFile(file); }}
        >
          <div className="px-6 py-4 border-b border-gray-200">
            <h4 className="font-medium text-gray-900">Besoins matériel ({materialNeeds.length})</h4>
          </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Descriptif</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Marque</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Référence</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Fournisseur</th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">Qté</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Lien</th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">Statut</th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {materialNeeds.map((need) => (
                    <tr key={need.id} className="hover:bg-gray-50">
                      {['descriptif', 'marque', 'reference', 'fournisseur', 'quantite', 'lien'].map((field) => (
                        <td key={field} className={`px-2 py-1 ${field === 'quantite' ? 'text-center' : ''}`}>
                          {editingNeedCell && editingNeedCell.id === need.id && editingNeedCell.field === field ? (
                            <input
                              autoFocus
                              defaultValue={need[field] || ''}
                              onBlur={(e) => { updateNeedField(need.id, field, e.target.value); setEditingNeedCell(null); }}
                              onKeyDown={(e) => { if (e.key === 'Enter') { updateNeedField(need.id, field, e.target.value); setEditingNeedCell(null); } if (e.key === 'Escape') setEditingNeedCell(null); }}
                              className={`w-full px-2 py-1 border border-blue-400 rounded outline-none ring-2 ring-blue-200 text-sm ${field === 'reference' ? 'font-mono' : ''} ${field === 'quantite' ? 'text-center' : ''}`}
                            />
                          ) : (
                            <div
                              onClick={() => setEditingNeedCell({ id: need.id, field })}
                              className={`cursor-text px-2 py-1 rounded hover:bg-blue-50 min-h-[32px] flex items-center text-sm text-gray-900 ${field === 'reference' ? 'font-mono' : ''} ${field === 'quantite' ? 'justify-center' : ''} ${!need[field] ? 'text-gray-300' : ''}`}
                            >
                              {need[field] || '-'}
                            </div>
                          )}
                        </td>
                      ))}
                      <td className="px-2 py-1 text-center">
                        {need.statut === 'demande_en_cours' && (
                          <span className="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-yellow-100 text-yellow-800 border border-yellow-200">Demande en cours</span>
                        )}
                      </td>
                      <td className="px-2 py-1 text-center">
                        <button
                          onClick={() => saveMaterialNeeds(materialNeeds.filter(n => n.id !== need.id))}
                          className="text-red-600 hover:text-red-800 p-1"
                          title="Supprimer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {/* Ligne vide permanente - crée un article dès qu'on tape */}
                  <tr className="bg-gray-50 hover:bg-gray-100">
                    {['descriptif', 'marque', 'reference', 'fournisseur', 'quantite', 'lien'].map((field) => (
                      <td key={field} className={`px-2 py-1 ${field === 'quantite' ? 'text-center' : ''}`}>
                        <input
                          value={needForm[field] || ''}
                          onChange={(e) => {
                            const newForm = { ...needForm, [field]: e.target.value };
                            setNeedForm(newForm);
                            // Dès qu'un caractère est tapé, créer la ligne
                            if (e.target.value && !Object.values(needForm).some(v => v)) {
                              const newNeed = { ...newForm, id: Date.now().toString(), dateCreation: new Date().toISOString() };
                              saveMaterialNeeds([...materialNeeds, newNeed]);
                              setNeedForm({ descriptif: '', marque: '', reference: '', fournisseur: '', quantite: '', lien: '' });
                              // Focus sur la cellule qu'on vient de remplir dans la nouvelle ligne
                              setTimeout(() => setEditingNeedCell({ id: newNeed.id, field }), 50);
                            }
                          }}
                          placeholder={field === 'descriptif' ? 'Nouvelle ligne...' : ''}
                          className={`w-full px-2 py-1 bg-transparent border-0 outline-none text-sm text-gray-600 placeholder-gray-300 ${field === 'reference' ? 'font-mono' : ''} ${field === 'quantite' ? 'text-center' : ''}`}
                        />
                      </td>
                    ))}
                    <td className="px-2 py-1"></td>
                    <td className="px-2 py-1"></td>
                  </tr>
                </tbody>
              </table>
            </div>
        </div>
      </div>
    )}

    {/* === SOUS-ONGLET : Commandes === */}
    {materialSubTab === 'orders' && (
      <div className="space-y-6">
    <div className="flex items-center justify-between">
      <div>
        <h3 className="text-lg font-semibold text-gray-900">Gestion des commandes</h3>
        <p className="text-sm text-gray-600">
          Total matériel: {getTotalMaterialCost().toLocaleString()}€ •
          Budget restant: <span className={getBudgetRemaining() >= 0 ? 'text-green-600' : 'text-red-600'}>
            {getBudgetRemaining().toLocaleString()}€
          </span>
        </p>
      </div>

      {/* Bouton import Google Sheet */}
      <div className="flex gap-2">
        <button
          onClick={fetchMaterialsFromGoogleSheet}
          disabled={isLoadingSheetMaterials}
          className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 disabled:opacity-50"
        >
          {isLoadingSheetMaterials ? (
            <Clock className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          <span>{isLoadingSheetMaterials ? 'Chargement...' : 'Importer depuis Sheet'}</span>
        </button>
      </div>
    </div>

    {/* Résumé budget vs matériel */}
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="bg-blue-50 p-4 rounded-lg">
        <p className="text-sm text-gray-600 mb-1">Budget total matériel</p>
        <p className="text-xl font-semibold text-blue-700">
          {parseFloat(project.prixMateriel || 0).toLocaleString()}€
        </p>
      </div>
      <div className="bg-orange-50 p-4 rounded-lg">
        <p className="text-sm text-gray-600 mb-1">Coût matériel</p>
        <p className="text-xl font-semibold text-orange-700">
          {getTotalMaterialCost().toLocaleString()}€
        </p>
      </div>
      <div className={`p-4 rounded-lg ${getBudgetRemaining() >= 0 ? 'bg-green-50' : 'bg-red-50'}`}>
        <p className="text-sm text-gray-600 mb-1">Budget restant</p>
        <p className={`text-xl font-semibold ${getBudgetRemaining() >= 0 ? 'text-green-700' : 'text-red-700'}`}>
          {getBudgetRemaining().toLocaleString()}€
        </p>
      </div>
    </div>

                {/* Formulaire d'ajout de matériel */}
                {isAddingMaterial && (
                  <div className="bg-white border border-gray-200 rounded-lg p-6">
                    <h4 className="text-lg font-semibold mb-4">Nouveau matériel</h4>
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Nom du matériel *</label>
                        <input
                          value={materialForm.nom}
                          onChange={(e) => setMaterialForm({...materialForm, nom: e.target.value})}
                          className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                          placeholder="Ex: Vis M6x20"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Fournisseur</label>
                        <input
                          value={materialForm.fournisseur}
                          onChange={(e) => setMaterialForm({...materialForm, fournisseur: e.target.value})}
                          className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                          placeholder="Ex: Leroy Merlin"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Quantité</label>
                        <input
                          type="number"
                          min="1"
                          value={materialForm.quantite}
                          onChange={(e) => setMaterialForm({...materialForm, quantite: parseInt(e.target.value) || 1})}
                          className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Prix unitaire (€)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={materialForm.prixUnitaire}
                          onChange={(e) => setMaterialForm({...materialForm, prixUnitaire: parseFloat(e.target.value) || 0})}
                          className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Statut</label>
                        <select
                          value={materialForm.statut}
                          onChange={(e) => setMaterialForm({...materialForm, statut: e.target.value})}
                          className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                        >
                          <option value="a_commander">À commander</option>
                          <option value="commande">Commandé</option>
                          <option value="recu">Reçu</option>
                          <option value="utilise">Utilisé</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Date de commande</label>
                        <input
                          type="date"
                          value={materialForm.dateCommande}
                          onChange={(e) => setMaterialForm({...materialForm, dateCommande: e.target.value})}
                          className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                        />
                      </div>
                    </div>
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                      <textarea
                        value={materialForm.description}
                        onChange={(e) => setMaterialForm({...materialForm, description: e.target.value})}
                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                        rows="2"
                        placeholder="Description détaillée du matériel..."
                      />
                    </div>
                    <div className="mb-4 p-3 bg-gray-50 rounded">
                      <p className="text-sm text-gray-600">
                        Total: {materialForm.quantite} × {materialForm.prixUnitaire}€ = 
                        <strong className="text-gray-900 ml-1">
                          {(materialForm.quantite * materialForm.prixUnitaire).toFixed(2)}€
                        </strong>
                      </p>
                    </div>
                    <div className="flex space-x-3">
                      <button
                        onClick={handleSaveMaterial}
                        className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2"
                      >
                        <Save className="h-4 w-4" />
                        <span>Ajouter</span>
                      </button>
                      <button
                        onClick={() => setIsAddingMaterial(false)}
                        className="px-4 py-2 border rounded-lg hover:bg-gray-50"
                      >
                        Annuler
                      </button>
                    </div>
                  </div>
                )}

                {/* Liste du matériel */}
                <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                  <div className="px-6 py-4 border-b border-gray-200">
                    <h4 className="font-medium text-gray-900">Liste du matériel ({materials.length})</h4>
                  </div>
                  
                  {materials.length === 0 ? (
                    <div className="text-center py-12">
                      <Settings className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-500">Aucun matériel ajouté</p>
                      <p className="text-sm text-gray-400">Cliquez sur "Ajouter matériel" pour commencer</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Matériel</th>
                            <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">Qté</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Prix U.</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Total</th>
                            <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">Statut</th>
                            <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {materials.map((material) => (
                            <tr key={material.id} className="hover:bg-gray-50">
                              <td className="px-6 py-4">
                                <div>
                                  <div className="font-medium text-gray-900">{material.nom}</div>
                                  {material.referenceProduit && (
                                    <div className="text-sm text-blue-600 font-mono">{material.referenceProduit}</div>
                                  )}
                                  {material.fournisseur && (
                                    <div className="text-sm text-gray-500">{material.fournisseur}</div>
                                  )}
                                  {material.dateLivraisonEstimee && (
                                    <div className="text-xs text-orange-600 mt-1">📅 Livraison: {material.dateLivraisonEstimee}</div>
                                  )}
                                </div>
                              </td>
                              <td className="px-6 py-4 text-center text-sm text-gray-900">
                                {material.quantite}
                              </td>
                              <td className="px-6 py-4 text-right text-sm text-gray-900">
                                {parseFloat(material.prixUnitaire).toFixed(2)}€
                              </td>
                              <td className="px-6 py-4 text-right text-sm font-medium text-gray-900">
                                {(material.total || 0).toFixed(2)}€
                              </td>
                              <td className="px-6 py-4 text-center">
                                <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full border ${getMaterialStatusColor(material.statut)}`}>
                                  {getMaterialStatusLabel(material.statut, material.etatCommande)}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-center">
                                <button
                                  onClick={() => saveMaterials(materials.filter(m => m.id !== material.id))}
                                  className="text-red-600 hover:text-red-800 p-1"
                                  title="Supprimer"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
    )}
              </div>
            )}

            {activeTab === 'planning' && (
              <InteractiveGanttChart projectTasks={projectTasks} project={project} setProjectTasks={setProjectTasks} />
            )}

            {activeTab === 'resources-time' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Heures vérifiées par technicien</h3>
                  <p className="text-sm text-gray-600">
                    Total heures vérifiées: {validatedTasks.reduce((sum, task) => {
                      // Priorité aux données de pointage réel
                      if (task.pointageDebut && task.pointageFin) {
                        const start = new Date(`2000-01-01T${task.pointageDebut}:00`);
                        const end = new Date(`2000-01-01T${task.pointageFin}:00`);
                        const hours = (end - start) / (1000 * 60 * 60);
                        const pauseHours = (task.pauseReelle || 0) / 60;
                        return sum + Math.max(0, hours - pauseHours);
                      }
                      // Sinon heures planifiées
                      return sum + calculateEffectiveHours(task.startTime, task.endTime, task.breakTime || 0);
                    }, 0).toFixed(1)}h sur {project.tempsAlloue || 0}h allouées
                  </p>
                </div>
              </div>

              {employees.length === 0 ? (
                <div className="text-center py-12">
                  <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">Aucun employé disponible</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {employees.map((employee) => {
                    // Filtrer les tâches vérifiées pour cet employé sur ce projet
                    const employeeValidatedTasks = validatedTasks.filter(task => task.employeeId === employee.id);

                    // Calculer les heures vérifiées (priorité aux données de pointage réel)
                    const totalValidatedHours = employeeValidatedTasks.reduce((sum, task) => {
                      if (task.pointageDebut && task.pointageFin) {
                        const start = new Date(`2000-01-01T${task.pointageDebut}:00`);
                        const end = new Date(`2000-01-01T${task.pointageFin}:00`);
                        const hours = (end - start) / (1000 * 60 * 60);
                        const pauseHours = (task.pauseReelle || 0) / 60;
                        return sum + Math.max(0, hours - pauseHours);
                      }
                      return sum + calculateEffectiveHours(task.startTime, task.endTime, task.breakTime || 0);
                    }, 0);

                    const isExpanded = expandedEmployees[employee.id];

                    // Ne pas afficher les employés sans heures vérifiées
                    if (employeeValidatedTasks.length === 0) return null;

                    return (
                      <div key={employee.id} className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                        {/* En-tête cliquable de l'employé */}
                        <div
                          className="p-4 bg-gray-50 border-b border-gray-200 cursor-pointer hover:bg-gray-100 transition-colors"
                          onClick={() => setExpandedEmployees(prev => ({
                            ...prev,
                            [employee.id]: !prev[employee.id]
                          }))}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                              {isExpanded ? (
                                <ChevronUp className="h-5 w-5 text-gray-500" />
                              ) : (
                                <ChevronDown className="h-5 w-5 text-gray-500" />
                              )}
                              <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                                <span className="text-green-600 font-semibold">
                                  {employee.prenom?.[0]}{employee.nom?.[0]}
                                </span>
                              </div>
                              <div>
                                <h4 className="font-medium text-gray-900">{employee.prenom} {employee.nom}</h4>
                                <p className="text-sm text-gray-500">{employee.statut}</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="flex items-center space-x-2">
                                <CheckCircle className="h-5 w-5 text-green-500" />
                                <p className="text-xl font-bold text-green-700">{totalValidatedHours.toFixed(1)}h</p>
                              </div>
                              <p className="text-sm text-gray-500">{employeeValidatedTasks.length} entrée(s) vérifiée(s)</p>
                            </div>
                          </div>
                        </div>

                        {/* Détail des tâches vérifiées - visible uniquement si déroulé */}
                        {isExpanded && employeeValidatedTasks.length > 0 && (
                          <div className="divide-y divide-gray-100">
                            {employeeValidatedTasks
                              .sort((a, b) => new Date(b.date) - new Date(a.date))
                              .map((task) => {
                              // Priorité aux données de pointage réel
                              let effectiveHours = 0;
                              if (task.pointageDebut && task.pointageFin) {
                                const start = new Date(`2000-01-01T${task.pointageDebut}:00`);
                                const end = new Date(`2000-01-01T${task.pointageFin}:00`);
                                const hours = (end - start) / (1000 * 60 * 60);
                                const pauseHours = (task.pauseReelle || 0) / 60;
                                effectiveHours = Math.max(0, hours - pauseHours);
                              } else {
                                effectiveHours = calculateEffectiveHours(task.startTime, task.endTime, task.breakTime || 0);
                              }

                              return (
                                <div key={task.id} className="p-3 hover:bg-gray-50 transition-colors">
                                  <div className="flex items-center justify-between">
                                    <div className="flex-1">
                                      <div className="flex items-center space-x-2 mb-1">
                                        <span className="text-sm font-medium text-gray-900">
                                          {new Date(task.date).toLocaleDateString('fr-FR', {
                                            weekday: 'short',
                                            day: 'numeric',
                                            month: 'short'
                                          })}
                                        </span>
                                        <span className="px-2 py-0.5 bg-green-100 text-green-800 rounded-full text-xs font-medium">
                                          ✓ Vérifié
                                        </span>
                                        {task.pointageValide && (
                                          <span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">
                                            Pointé
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-sm text-gray-600">
                                        {task.description || task.ganttTaskName || 'Intervention'}
                                      </p>
                                    </div>

                                    <div className="text-right ml-4">
                                      <div className="flex items-center space-x-1 text-sm text-gray-500">
                                        <Clock className="h-4 w-4" />
                                        <span>
                                          {task.pointageDebut || task.startTime} - {task.pointageFin || task.endTime}
                                        </span>
                                      </div>
                                      <p className="text-sm font-semibold text-green-700 mt-1">
                                        {effectiveHours.toFixed(1)}h
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Message si aucune heure vérifiée */}
                  {validatedTasks.length === 0 && (
                    <div className="text-center py-8 bg-gray-50 rounded-lg">
                      <Clock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-500">Aucune heure vérifiée pour ce projet</p>
                      <p className="text-sm text-gray-400 mt-1">Les heures apparaîtront ici après validation dans le module "Validation des Heures"</p>
                    </div>
                  )}
                </div>
              )}

              {/* Résumé statistique */}
              {(() => {
                const TAUX_HORAIRE = 80; // €/heure
                const totalHeuresVerifiees = validatedTasks.reduce((sum, task) => {
                  // Priorité aux données de pointage réel
                  if (task.pointageDebut && task.pointageFin) {
                    const start = new Date(`2000-01-01T${task.pointageDebut}:00`);
                    const end = new Date(`2000-01-01T${task.pointageFin}:00`);
                    const hours = (end - start) / (1000 * 60 * 60);
                    const pauseHours = (task.pauseReelle || 0) / 60;
                    return sum + Math.max(0, hours - pauseHours);
                  }
                  return sum + calculateEffectiveHours(task.startTime, task.endTime, task.breakTime || 0);
                }, 0);
                const tempsAlloue = parseFloat(syncedProject.tempsAlloue) || 0;
                const tempsRestant = Math.max(0, tempsAlloue - totalHeuresVerifiees);
                const coutMainOeuvre = totalHeuresVerifiees * TAUX_HORAIRE;

                return (
                  <div className="bg-gray-800 border border-gray-700 rounded-lg p-4 shadow-sm">
                    <h4 className="font-medium text-white mb-3">Synthèse des heures vérifiées</h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="bg-blue-600 rounded-lg p-3">
                        <p className="text-sm text-white font-medium">Temps alloué</p>
                        <p className="text-xl font-bold text-white">{tempsAlloue}h</p>
                      </div>
                      <div className="bg-purple-600 rounded-lg p-3">
                        <p className="text-sm text-white font-medium">Heures vérifiées</p>
                        <p className="text-xl font-bold text-white">{totalHeuresVerifiees.toFixed(1)}h</p>
                      </div>
                      <div className={`rounded-lg p-3 ${tempsRestant > 0 ? 'bg-green-600' : 'bg-orange-600'}`}>
                        <p className="text-sm text-white font-medium">Temps restant</p>
                        <p className="text-xl font-bold text-white">
                          {tempsRestant.toFixed(1)}h
                        </p>
                      </div>
                      <div className="bg-gray-600 rounded-lg p-3">
                        <p className="text-sm text-white font-medium">Coût main d'œuvre</p>
                        <p className="text-xl font-bold text-white">{coutMainOeuvre.toLocaleString()}€</p>
                        <p className="text-xs text-gray-200">(taux: {TAUX_HORAIRE}€/h)</p>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
          </div>
        </div>
        <CSVImportModal
        isOpen={showCSVImport}
        onClose={() => setShowCSVImport(false)}
        onImport={handleCSVImport}
        projectId={project.id}
      />
      </div>
    );
  };

  // Module de suivi des projets amélioré - Style Asana
  const ProjectTrackingModule = () => {
    const [projects, setProjects] = useState([]);
    const [selectedProject, setSelectedProject] = useState(null);
    // Préserver l'onglet actif via localStorage
    const [projectTab, setProjectTab] = useState(() => {
      return localStorage.getItem('seram_projectTab') || 'bi';
    });

    // États pour la sidebar style Asana
    const [selectedClient, setSelectedClient] = useState(null);
    const [expandedSections, setExpandedSections] = useState({ bi: true, ticket: true });
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

    // Sauvegarder l'onglet quand il change
    const handleTabChange = (tab) => {
      setProjectTab(tab);
      localStorage.setItem('seram_projectTab', tab);
    };

    // Fonction pour clôturer un projet
    const handleCloseProject = (projectId, e) => {
      e.stopPropagation(); // Empêcher le clic de sélectionner le projet

      if (!window.confirm('Êtes-vous sûr de vouloir clôturer ce projet ?')) return;

      // Mettre à jour le projet
      const updatedProjects = projects.map(p =>
        p.id === projectId ? { ...p, statut: 'cloture', dateCloture: new Date().toISOString() } : p
      );
      setProjects(updatedProjects);
      localStorage.setItem('seram_projects', JSON.stringify(updatedProjects));
      saveData('projects', updatedProjects);

      // Mettre à jour aussi le BI correspondant
      const project = projects.find(p => p.id === projectId);
      if (project) {
        const savedBis = JSON.parse(localStorage.getItem('seram_bis') || '[]');
        const updatedBis = savedBis.map(bi =>
          bi.id === project.biId ? { ...bi, statut: 'cloture', dateCloture: new Date().toISOString() } : bi
        );
        localStorage.setItem('seram_bis', JSON.stringify(updatedBis));
        saveData('bis', updatedBis);
      }
    };

    // Fonction pour rouvrir un projet clôturé
    const handleReopenProject = (projectId, e) => {
      e.stopPropagation();

      if (!window.confirm('Êtes-vous sûr de vouloir rouvrir ce projet ?')) return;

      const updatedProjects = projects.map(p =>
        p.id === projectId ? { ...p, statut: 'en_cours', dateCloture: null } : p
      );
      setProjects(updatedProjects);
      localStorage.setItem('seram_projects', JSON.stringify(updatedProjects));
      saveData('projects', updatedProjects);

      // Mettre à jour aussi le BI correspondant
      const project = projects.find(p => p.id === projectId);
      if (project) {
        const savedBis = JSON.parse(localStorage.getItem('seram_bis') || '[]');
        const updatedBis = savedBis.map(bi =>
          bi.id === project.biId ? { ...bi, statut: 'en_cours', dateCloture: null } : bi
        );
        localStorage.setItem('seram_bis', JSON.stringify(updatedBis));
        saveData('bis', updatedBis);
      }
    };

    // Fonction pour recalculer l'avancement des projets
    const updateProjectsProgress = (bisArray) => {
      return bisArray.map(bi => {
        const savedSubTasks = localStorage.getItem(`seram_subtasks_proj-${bi.id}`);
        if (savedSubTasks) {
          try {
            const tasks = JSON.parse(savedSubTasks);
            const totalTasks = tasks.length;
            const completedTasks = tasks.filter(t => t.statut === 'termine').length;
            const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
            return { ...bi, pourcentageAvancement: progress };
          } catch (error) {
            console.error('Erreur calcul avancement:', error);
          }
        }
        return bi;
      });
    };

    // Grouper les projets par client et trier par nombre de projets
    const getClientGroups = () => {
      const clientMap = {};

      projects.forEach(project => {
        const clientName = project.client || 'Client non défini';
        if (!clientMap[clientName]) {
          clientMap[clientName] = {
            name: clientName,
            bis: [],
            tickets: [],
            totalProjects: 0,
            bisEnCours: 0,
            ticketsEnCours: 0
          };
        }

        if (project.type === 'Ticket') {
          clientMap[clientName].tickets.push(project);
          if (project.statut !== 'cloture') clientMap[clientName].ticketsEnCours++;
        } else {
          clientMap[clientName].bis.push(project);
          if (project.statut !== 'cloture') clientMap[clientName].bisEnCours++;
        }
        clientMap[clientName].totalProjects++;
      });

      // Convertir en tableau et trier par nombre de projets EN COURS (pas les clôturés)
      return Object.values(clientMap).sort((a, b) => {
        const aEnCours = a.bisEnCours + a.ticketsEnCours;
        const bEnCours = b.bisEnCours + b.ticketsEnCours;
        if (bEnCours !== aEnCours) return bEnCours - aEnCours;
        return a.name.localeCompare(b.name);
      });
    };

    const clientGroups = getClientGroups();

    // Basculer l'état d'une section (BI ou Ticket)
    const toggleSection = (section) => {
      setExpandedSections(prev => ({
        ...prev,
        [section]: !prev[section]
      }));
    };

    // Sélectionner un client
    const handleClientSelect = (clientName) => {
      setSelectedClient(clientName === selectedClient ? null : clientName);
      setExpandedSections({ bi: true, ticket: true }); // Réouvrir les sections
    };

    // Obtenir les projets du client sélectionné
    const getSelectedClientProjects = () => {
      if (!selectedClient) return { bis: [], tickets: [] };
      const client = clientGroups.find(c => c.name === selectedClient);
      return client || { bis: [], tickets: [] };
    };

    useEffect(() => {
  // Charger depuis Firebase en priorité (temps réel, SANS saveData dans callback pour éviter boucles)
  loadData('bis', (firebaseData) => {
    if (firebaseData) {
      let bisArray = Array.isArray(firebaseData) ? firebaseData : Object.values(firebaseData);

      // Recalculer l'avancement (localement seulement, pas de save dans callback)
      bisArray = updateProjectsProgress(bisArray);

      // Mettre en cache localStorage (lecture seule, pas de saveData)
      localStorage.setItem('seram_bis', JSON.stringify(bisArray));

      // Créer/Recréer TOUS les projets depuis Firebase (source de vérité)
      const freshProjects = bisArray.map(bi => ({
        id: `proj-${bi.id}`,
        biId: bi.id,
        biReference: bi.reference,
        type: bi.type || 'BI',
        client: bi.clientNom || 'Client non défini',
        title: `Projet ${bi.reference}`,
        description: bi.description || '',
        statut: bi.statut || 'planifie',
        priority: 'normale',
        budget: bi.budget || '0',
        tempsAlloue: bi.tempsAlloue || '0',
        prixMateriel: bi.prixMateriel || '0',
        pourcentageAvancement: bi.pourcentageAvancement || 0,
        dateDebut: bi.dateDebut || new Date().toISOString().split('T')[0],
        dateFinPrevue: bi.dateFinPrevue || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        dateCloture: bi.dateCloture || null,
        createdAt: bi.dateCreation || new Date().toISOString()
      }));

      setProjects(freshProjects);
      localStorage.setItem('seram_projects', JSON.stringify(freshProjects));
    } else {
      // Si pas de données Firebase, essayer localStorage comme backup
      const savedBis = localStorage.getItem('seram_bis');
      if (savedBis) {
        let bisData = JSON.parse(savedBis);
        bisData = updateProjectsProgress(bisData);
        localStorage.setItem('seram_bis', JSON.stringify(bisData));

        const autoProjects = bisData.map(bi => ({
          id: `proj-${bi.id}`,
          biId: bi.id,
          biReference: bi.reference,
          type: bi.type || 'BI',
          client: bi.clientNom || 'Client non défini',
          title: `Projet ${bi.reference}`,
          description: bi.description || '',
          statut: bi.statut || 'planifie',
          priority: 'normale',
          budget: bi.budget || '0',
          tempsAlloue: bi.tempsAlloue || '0',
          prixMateriel: bi.prixMateriel || '0',
          pourcentageAvancement: bi.pourcentageAvancement || 0,
          dateDebut: bi.dateDebut || new Date().toISOString().split('T')[0],
          dateFinPrevue: bi.dateFinPrevue || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          dateCloture: bi.dateCloture || null,
          createdAt: new Date().toISOString()
        }));

        setProjects(autoProjects);
        localStorage.setItem('seram_projects', JSON.stringify(autoProjects));
      } else {
        setProjects([]);
        localStorage.removeItem('seram_projects');
      }
    }
  });
}, []);

    const isProjectLate = (project) => {
      const today = new Date();
      const endDate = new Date(project.dateFinPrevue);
      return today > endDate && project.statut !== 'termine' && project.statut !== 'cloture';
    };

    // Filtrer les projets selon l'onglet actif
    const biProjects = projects.filter(p => (p.type === 'BI' || !p.type) && p.statut !== 'cloture');
    const ticketProjects = projects.filter(p => p.type === 'Ticket' && p.statut !== 'cloture');
    const closedProjects = projects.filter(p => p.statut === 'cloture');

    const getFilteredProjects = () => {
      switch (projectTab) {
        case 'bi': return biProjects;
        case 'ticket': return ticketProjects;
        case 'cloture': return closedProjects;
        default: return biProjects;
      }
    };

    const filteredProjects = getFilteredProjects();

    const stats = {
      total: projects.length,
      bis: biProjects.length,
      tickets: ticketProjects.length,
      clotures: closedProjects.length,
      // Projets actifs = tous les projets non clôturés et non terminés
      enCours: projects.filter(p => p.statut !== 'cloture' && p.statut !== 'termine').length,
      enRetard: projects.filter(p => (p.statut === 'en_retard' || isProjectLate(p)) && p.statut !== 'cloture').length,
      termines: projects.filter(p => p.statut === 'termine' || p.statut === 'cloture').length,
      budgetTotal: projects.filter(p => p.statut !== 'cloture').reduce((sum, p) => sum + parseFloat(p.budget || 0), 0),
      tempsTotal: projects.filter(p => p.statut !== 'cloture').reduce((sum, p) => sum + parseFloat(p.tempsAlloue || 0), 0)
    };

    if (selectedProject) {
      return (
        <ProjectDetail 
          project={selectedProject} 
          onBack={() => setSelectedProject(null)}
        />
      );
    }

    return (
      <div className="flex h-[calc(100vh-120px)]">
        {/* Sidebar gauche - Liste des clients style Asana */}
        <div className={`${sidebarCollapsed ? 'w-12' : 'w-72'} bg-gray-50 border-r border-gray-200 flex flex-col transition-all duration-300`}>
          {/* Header sidebar */}
          <div className="p-4 border-b border-gray-200 flex items-center justify-between">
            {!sidebarCollapsed && (
              <div className="flex items-center space-x-2">
                <ClipboardList className="h-5 w-5 text-purple-600" />
                <h2 className="font-semibold text-gray-900">Clients</h2>
                <span className="bg-purple-100 text-purple-700 text-xs px-2 py-0.5 rounded-full">
                  {clientGroups.length}
                </span>
              </div>
            )}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="p-1 hover:bg-gray-200 rounded transition-colors"
              title={sidebarCollapsed ? "Agrandir" : "Réduire"}
            >
              {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          </div>

          {/* Liste des clients */}
          {!sidebarCollapsed && (
            <div className="flex-1 overflow-y-auto p-2">
              {clientGroups.length === 0 ? (
                <div className="text-center py-8 text-gray-500 text-sm">
                  Aucun projet
                </div>
              ) : (
                <div className="space-y-1">
                  {clientGroups.map((client, index) => (
                    <button
                      key={client.name}
                      onClick={() => handleClientSelect(client.name)}
                      className={`w-full text-left p-3 rounded-lg transition-all ${
                        selectedClient === client.name
                          ? 'bg-purple-100 border-l-4 border-purple-500'
                          : 'hover:bg-gray-100 border-l-4 border-transparent'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <p className={`font-medium truncate ${
                            selectedClient === client.name ? 'text-purple-900' : 'text-gray-900'
                          }`}>
                            {client.name}
                          </p>
                          <div className="flex items-center space-x-2 mt-1">
                            {client.bisEnCours > 0 && (
                              <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
                                {client.bisEnCours} BI
                              </span>
                            )}
                            {client.ticketsEnCours > 0 && (
                              <span className="text-xs bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded">
                                {client.ticketsEnCours} Ticket
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="ml-2 flex flex-col items-end">
                          <span className={`text-lg font-bold ${
                            selectedClient === client.name ? 'text-purple-600' : 'text-gray-400'
                          }`}>
                            {client.totalProjects}
                          </span>
                          <span className="text-[10px] text-gray-400">projets</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Stats rapides en bas de sidebar */}
          {!sidebarCollapsed && (
            <div className="p-3 border-t border-gray-200 bg-white">
              <div className="grid grid-cols-2 gap-2 text-center text-xs">
                <div className="bg-blue-50 rounded p-2">
                  <p className="font-bold text-blue-600">{stats.bis}</p>
                  <p className="text-blue-500">BI actifs</p>
                </div>
                <div className="bg-orange-50 rounded p-2">
                  <p className="font-bold text-orange-600">{stats.tickets}</p>
                  <p className="text-orange-500">Tickets</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Panneau principal - Contenu du client sélectionné */}
        <div className="flex-1 overflow-hidden flex flex-col bg-white">
          {/* Header principal */}
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <ClipboardList className="h-8 w-8 text-purple-600" />
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">
                    {selectedClient ? selectedClient : 'Suivi des Projets'}
                  </h1>
                  <p className="text-gray-600 text-sm">
                    {selectedClient
                      ? `${getSelectedClientProjects().bis.filter(p => p.statut !== 'cloture').length} BI en cours, ${getSelectedClientProjects().tickets.filter(p => p.statut !== 'cloture').length} tickets`
                      : 'Sélectionnez un client pour voir ses projets'}
                  </p>
                </div>
              </div>

              {/* Mini stats */}
              <div className="flex items-center space-x-4">
                <div className="text-right">
                  <p className="text-xs text-gray-500">Budget total</p>
                  <p className="font-semibold text-green-600">{stats.budgetTotal.toLocaleString()}€</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-500">En retard</p>
                  <p className={`font-semibold ${stats.enRetard > 0 ? 'text-red-600' : 'text-green-600'}`}>
                    {stats.enRetard}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Contenu scrollable */}
          <div className="flex-1 overflow-y-auto p-6">
            {!selectedClient ? (
              /* Vue globale quand aucun client n'est sélectionné */
              <div className="space-y-6">
                {/* Statistiques globales */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl p-4 text-white">
                    <p className="text-purple-100 text-sm">Projets Actifs</p>
                    <p className="text-3xl font-bold">{stats.enCours}</p>
                    <p className="text-purple-200 text-xs mt-1">{stats.enRetard} en retard</p>
                  </div>
                  <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-4 text-white">
                    <p className="text-blue-100 text-sm">Bons d'Intervention</p>
                    <p className="text-3xl font-bold">{stats.bis}</p>
                  </div>
                  <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl p-4 text-white">
                    <p className="text-orange-100 text-sm">Tickets</p>
                    <p className="text-3xl font-bold">{stats.tickets}</p>
                  </div>
                  <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl p-4 text-white">
                    <p className="text-green-100 text-sm">Terminés</p>
                    <p className="text-3xl font-bold">{stats.clotures}</p>
                  </div>
                </div>

              </div>
            ) : (
              /* Vue détaillée du client sélectionné */
              <div className="space-y-4">
                {/* Section BI */}
                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <button
                    onClick={() => toggleSection('bi')}
                    className="w-full p-4 flex items-center justify-between bg-blue-50 hover:bg-blue-100 transition-colors"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
                        <FileText className="h-4 w-4 text-white" />
                      </div>
                      <div className="text-left">
                        <h3 className="font-semibold text-blue-900">Bons d'Intervention</h3>
                        <p className="text-sm text-blue-600">
                          {getSelectedClientProjects().bis.filter(p => p.statut !== 'cloture').length} en cours
                        </p>
                      </div>
                    </div>
                    <ChevronDown className={`h-5 w-5 text-blue-500 transition-transform ${expandedSections.bi ? 'rotate-180' : ''}`} />
                  </button>

                  {expandedSections.bi && (
                    <div className="divide-y divide-gray-100">
                      {getSelectedClientProjects().bis.length === 0 ? (
                        <div className="p-6 text-center text-gray-500">
                          Aucun BI pour ce client
                        </div>
                      ) : (
                        [...getSelectedClientProjects().bis]
                          .sort((a, b) => {
                            // Trier : non-clôturés d'abord en ordre croissant, puis clôturés
                            const aIsClosed = a.statut === 'cloture';
                            const bIsClosed = b.statut === 'cloture';
                            if (aIsClosed !== bIsClosed) return aIsClosed ? 1 : -1;
                            const numA = parseInt(a.biReference?.replace(/\D/g, '')) || 0;
                            const numB = parseInt(b.biReference?.replace(/\D/g, '')) || 0;
                            return numA - numB; // Ordre croissant
                          })
                          .map(project => {
                          const isLate = isProjectLate(project);
                          const isClosed = project.statut === 'cloture';
                          return (
                            <div
                              key={project.id}
                              className={`p-4 hover:bg-gray-50 cursor-pointer transition-colors ${isClosed ? 'opacity-60' : ''}`}
                              onClick={() => setSelectedProject(project)}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-3 flex-1">
                                  <div className={`w-1 h-10 rounded-full ${isClosed ? 'bg-green-500' : isLate ? 'bg-red-500' : 'bg-blue-500'}`} />
                                  <p className="font-medium text-gray-900 w-24 flex-shrink-0">{project.biReference}</p>
                                  <p className="text-sm text-gray-500 truncate flex-1 max-w-md">{project.description}</p>
                                </div>
                                <div className="flex items-center space-x-3">
                                  <div className="text-right">
                                    <div className="flex items-center space-x-2">
                                      <div className="w-20 bg-gray-200 rounded-full h-2">
                                        <div
                                          className={`h-2 rounded-full ${isClosed ? 'bg-green-500' : 'bg-blue-500'}`}
                                          style={{ width: `${isClosed ? 100 : project.pourcentageAvancement || 0}%` }}
                                        />
                                      </div>
                                      <span className="text-sm font-medium text-gray-600">
                                        {isClosed ? 100 : project.pourcentageAvancement || 0}%
                                      </span>
                                    </div>
                                    <p className="text-xs text-gray-400">{parseFloat(project.budget || 0).toLocaleString()}€</p>
                                  </div>
                                  <ArrowRight className="h-4 w-4 text-gray-400" />
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                {/* Section Tickets */}
                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <button
                    onClick={() => toggleSection('ticket')}
                    className="w-full p-4 flex items-center justify-between bg-orange-50 hover:bg-orange-100 transition-colors"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
                        <AlertCircle className="h-4 w-4 text-white" />
                      </div>
                      <div className="text-left">
                        <h3 className="font-semibold text-orange-900">Tickets</h3>
                        <p className="text-sm text-orange-600">
                          {getSelectedClientProjects().tickets.filter(p => p.statut !== 'cloture').length} en cours
                        </p>
                      </div>
                    </div>
                    <ChevronDown className={`h-5 w-5 text-orange-500 transition-transform ${expandedSections.ticket ? 'rotate-180' : ''}`} />
                  </button>

                  {expandedSections.ticket && (
                    <div className="divide-y divide-gray-100">
                      {getSelectedClientProjects().tickets.length === 0 ? (
                        <div className="p-6 text-center text-gray-500">
                          Aucun ticket pour ce client
                        </div>
                      ) : (
                        [...getSelectedClientProjects().tickets]
                          .sort((a, b) => {
                            // Trier : non-clôturés d'abord en ordre croissant, puis clôturés
                            const aIsClosed = a.statut === 'cloture';
                            const bIsClosed = b.statut === 'cloture';
                            if (aIsClosed !== bIsClosed) return aIsClosed ? 1 : -1;
                            const numA = parseInt(a.biReference?.replace(/\D/g, '')) || 0;
                            const numB = parseInt(b.biReference?.replace(/\D/g, '')) || 0;
                            return numA - numB; // Ordre croissant
                          })
                          .map(project => {
                          const isLate = isProjectLate(project);
                          const isClosed = project.statut === 'cloture';
                          return (
                            <div
                              key={project.id}
                              className={`p-4 hover:bg-gray-50 cursor-pointer transition-colors ${isClosed ? 'opacity-60' : ''}`}
                              onClick={() => setSelectedProject(project)}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-3 flex-1">
                                  <div className={`w-1 h-10 rounded-full ${isClosed ? 'bg-green-500' : isLate ? 'bg-red-500' : 'bg-orange-500'}`} />
                                  <p className="font-medium text-gray-900 w-24 flex-shrink-0">{project.biReference}</p>
                                  <p className="text-sm text-gray-500 truncate flex-1 max-w-md">{project.description}</p>
                                </div>
                                <div className="flex items-center space-x-3">
                                  <div className="text-right">
                                    <div className="flex items-center space-x-2">
                                      <div className="w-20 bg-gray-200 rounded-full h-2">
                                        <div
                                          className={`h-2 rounded-full ${isClosed ? 'bg-green-500' : 'bg-orange-500'}`}
                                          style={{ width: `${isClosed ? 100 : project.pourcentageAvancement || 0}%` }}
                                        />
                                      </div>
                                      <span className="text-sm font-medium text-gray-600">
                                        {isClosed ? 100 : project.pourcentageAvancement || 0}%
                                      </span>
                                    </div>
                                    <p className="text-xs text-gray-400">{parseFloat(project.budget || 0).toLocaleString()}€</p>
                                  </div>
                                  <ArrowRight className="h-4 w-4 text-gray-400" />
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Module Nettoyeur PDF Solidworks
  const PDFCleanerModule = () => {
    // Mode: 'auto' pour SolidWorks automatique, 'manual' pour édition manuelle
    const [activeMode, setActiveMode] = useState('auto');

    // États communs
    const [currentFile, setCurrentFile] = useState(null);
    const [originalPdfDoc, setOriginalPdfDoc] = useState(null);
    const [originalArrayBuffer, setOriginalArrayBuffer] = useState(null);
    const [processedPdfBlob, setProcessedPdfBlob] = useState(null);
    const [processedPdfDoc, setProcessedPdfDoc] = useState(null);
    const [currentPageOriginal, setCurrentPageOriginal] = useState(1);
    const [currentPageProcessed, setCurrentPageProcessed] = useState(1);
    const [totalPages, setTotalPages] = useState(0);
    const [isProcessing, setIsProcessing] = useState(false);
    const [isDragOver, setIsDragOver] = useState(false);
    const [statusMessage, setStatusMessage] = useState({ text: '', type: '' });
    const [showPreview, setShowPreview] = useState(false);

    // États pour le mode manuel
    const [textElements, setTextElements] = useState([]); // Tous les éléments de texte détectés
    const [selectedElements, setSelectedElements] = useState(new Set()); // IDs des éléments sélectionnés pour suppression
    const [editingElement, setEditingElement] = useState(null); // Élément en cours d'édition
    const [editedTexts, setEditedTexts] = useState({}); // { elementId: newText }
    const [currentPageManual, setCurrentPageManual] = useState(1);
    const [hoveredElement, setHoveredElement] = useState(null);
    const [canvasScale, setCanvasScale] = useState(1.5);

    const canvasOriginalRef = useRef(null);
    const canvasProcessedRef = useRef(null);
    const canvasManualRef = useRef(null);
    const overlayRef = useRef(null);
    const fileInputRef = useRef(null);

    // Charger PDF.js et jsPDF dynamiquement
    useEffect(() => {
      // Charger PDF.js
      if (!window.pdfjsLib) {
        const pdfScript = document.createElement('script');
        pdfScript.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.11.338/pdf.min.js';
        pdfScript.onload = () => {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.11.338/pdf.worker.min.js';
        };
        document.head.appendChild(pdfScript);
      }

      // Charger jsPDF
      if (!window.jspdf) {
        const jspdfScript = document.createElement('script');
        jspdfScript.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
        document.head.appendChild(jspdfScript);
      }
    }, []);

    const showStatus = (text, type) => {
      setStatusMessage({ text, type });
      setTimeout(() => setStatusMessage({ text: '', type: '' }), 5000);
    };

    const handleDragOver = (e) => {
      e.preventDefault();
      setIsDragOver(true);
    };

    const handleDragLeave = () => {
      setIsDragOver(false);
    };

    const handleDrop = (e) => {
      e.preventDefault();
      setIsDragOver(false);
      const files = e.dataTransfer.files;
      if (files.length > 0) {
        const file = files[0];
        if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
          handleFile(file);
        } else {
          showStatus('Veuillez sélectionner un fichier PDF valide', 'error');
        }
      }
    };

    const handleFileSelect = (e) => {
      if (e.target.files.length > 0) {
        handleFile(e.target.files[0]);
      }
    };

    const handleFile = async (file) => {
      // Vérifier que les librairies sont chargées
      if (!window.pdfjsLib || !window.jspdf) {
        showStatus('Chargement des librairies en cours, veuillez réessayer dans quelques secondes...', 'error');
        return;
      }

      setCurrentFile(file);
      setIsProcessing(true);
      setShowPreview(false);

      try {
        const arrayBuffer = await file.arrayBuffer();

        // Créer une copie de l'ArrayBuffer pour le conserver (l'original sera détaché par PDF.js)
        const arrayBufferCopy = arrayBuffer.slice(0);
        setOriginalArrayBuffer(arrayBufferCopy);

        const loadingTask = window.pdfjsLib.getDocument({
          data: arrayBuffer,
          cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@2.11.338/cmaps/',
          cMapPacked: true,
        });

        const pdf = await loadingTask.promise;
        setOriginalPdfDoc(pdf);
        setTotalPages(pdf.numPages);
        setCurrentPageOriginal(1);
        setCurrentPageProcessed(1);
        setCurrentPageManual(1);

        if (activeMode === 'auto') {
          // Mode automatique SolidWorks
          await processPDF(pdf, file);
        } else {
          // Mode manuel - extraire tous les éléments de texte
          await extractAllTextElements(pdf);
        }

        setIsProcessing(false);
        setShowPreview(true);
      } catch (error) {
        console.error('Erreur:', error);
        showStatus('Erreur lors du traitement du fichier: ' + error.message, 'error');
        setIsProcessing(false);
      }
    };

    // Extraire tous les éléments de texte du PDF pour le mode manuel
    const extractAllTextElements = async (pdf) => {
      const allElements = [];
      let elementId = 0;

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        const viewport = page.getViewport({ scale: 1 });

        console.log(`Page ${pageNum}: ${textContent.items.length} items de texte`);

        for (const item of textContent.items) {
          if (item.str && item.str.trim()) {
            const transform = item.transform;
            // Coordonnées PDF (origine en bas à gauche)
            const x = transform[4];
            const y = transform[5];
            const width = item.width || 100;
            const height = item.height || Math.abs(transform[3]) || 12;

            // Convertir en coordonnées canvas (origine en haut à gauche)
            const canvasY = viewport.height - y;

            // Debug pour le texte SolidWorks
            if (item.str.includes('SOLIDWORKS') || item.str.includes('ducatif') || item.str.includes('Produit')) {
              console.log('=== TEXTE SOLIDWORKS DÉTECTÉ ===');
              console.log('Texte:', item.str);
              console.log('Transform:', transform);
              console.log('x:', x, 'y:', y, 'width:', width, 'height:', height);
              console.log('Item complet:', item);
              console.log('===============================');
            }

            allElements.push({
              id: `text_${elementId++}`,
              pageNum,
              text: item.str,
              x,
              y, // Coordonnée PDF originale
              canvasY, // Coordonnée pour l'affichage canvas
              width,
              height,
              fontName: item.fontName || 'unknown',
              transform: transform,
              viewportHeight: viewport.height,
              viewportWidth: viewport.width,
              // Garder les infos brutes pour debug
              rawItem: item
            });
          }
        }
      }

      setTextElements(allElements);
      setSelectedElements(new Set());
      setEditedTexts({});
      showStatus(`${allElements.length} éléments de texte détectés sur ${pdf.numPages} page(s)`, 'success');
    };

    // Rendre les pages quand le preview est affiché et les canvas sont disponibles
    useEffect(() => {
      if (showPreview && originalPdfDoc && processedPdfDoc) {
        const renderPreviews = async () => {
          // Petit délai pour s'assurer que les canvas sont montés
          await new Promise(resolve => setTimeout(resolve, 100));

          if (canvasOriginalRef.current) {
            await renderPage(originalPdfDoc, currentPageOriginal, canvasOriginalRef.current, false);
          }
          if (canvasProcessedRef.current) {
            await renderPage(processedPdfDoc, currentPageProcessed, canvasProcessedRef.current, false);
          }
        };
        renderPreviews();
      }
    }, [showPreview, originalPdfDoc, processedPdfDoc]);

    // Rendre le canvas en mode manuel avec les rectangles de texte
    useEffect(() => {
      if (showPreview && activeMode === 'manual' && originalPdfDoc && canvasManualRef.current) {
        renderManualPage();
      }
    }, [showPreview, activeMode, originalPdfDoc, currentPageManual, textElements, selectedElements, hoveredElement, editedTexts]);

    const renderManualPage = async () => {
      if (!originalPdfDoc || !canvasManualRef.current) return;

      try {
        const page = await originalPdfDoc.getPage(currentPageManual);
        const canvas = canvasManualRef.current;
        const context = canvas.getContext('2d');
        const viewport = page.getViewport({ scale: canvasScale });

        canvas.height = viewport.height;
        canvas.width = viewport.width;

        // Rendre la page PDF
        await page.render({
          canvasContext: context,
          viewport: viewport
        }).promise;

        // Dessiner les rectangles sur les éléments de texte de cette page
        const pageElements = textElements.filter(el => el.pageNum === currentPageManual);

        for (const element of pageElements) {
          const isSelected = selectedElements.has(element.id);
          const isHovered = hoveredElement === element.id;
          const isEdited = editedTexts[element.id] !== undefined;

          // Calculer les coordonnées du rectangle avec le scale
          const rectX = element.x * canvasScale;
          const rectY = (element.viewportHeight - element.y - element.height) * canvasScale;
          const rectWidth = element.width * canvasScale;
          const rectHeight = (element.height + 4) * canvasScale;

          // Couleur selon l'état
          if (isSelected) {
            // Rouge pour les éléments à supprimer
            context.fillStyle = 'rgba(239, 68, 68, 0.3)';
            context.strokeStyle = 'rgba(239, 68, 68, 0.8)';
          } else if (isEdited) {
            // Orange pour les éléments modifiés
            context.fillStyle = 'rgba(251, 146, 60, 0.3)';
            context.strokeStyle = 'rgba(251, 146, 60, 0.8)';
          } else if (isHovered) {
            // Bleu pour le survol
            context.fillStyle = 'rgba(59, 130, 246, 0.2)';
            context.strokeStyle = 'rgba(59, 130, 246, 0.8)';
          } else {
            // Transparent par défaut - ne pas dessiner
            continue;
          }

          context.lineWidth = 2;
          context.fillRect(rectX, rectY, rectWidth, rectHeight);
          context.strokeRect(rectX, rectY, rectWidth, rectHeight);
        }
      } catch (error) {
        console.error('Erreur rendu page manuel:', error);
      }
    };

    // Gérer le clic sur le canvas manuel
    const handleCanvasClick = (e) => {
      if (!canvasManualRef.current || activeMode !== 'manual') return;

      const canvas = canvasManualRef.current;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;

      const clickX = (e.clientX - rect.left) * scaleX;
      const clickY = (e.clientY - rect.top) * scaleY;

      // Trouver l'élément cliqué
      const pageElements = textElements.filter(el => el.pageNum === currentPageManual);

      for (const element of pageElements) {
        const rectX = element.x * canvasScale;
        const rectY = (element.viewportHeight - element.y - element.height) * canvasScale;
        const rectWidth = element.width * canvasScale;
        const rectHeight = (element.height + 4) * canvasScale;

        if (clickX >= rectX && clickX <= rectX + rectWidth &&
            clickY >= rectY && clickY <= rectY + rectHeight) {
          // Clic simple = sélection/désélection pour suppression
          toggleElementSelection(element.id);
          return;
        }
      }
    };

    // Gérer le double-clic pour édition
    const handleCanvasDoubleClick = (e) => {
      if (!canvasManualRef.current || activeMode !== 'manual') return;

      const canvas = canvasManualRef.current;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;

      const clickX = (e.clientX - rect.left) * scaleX;
      const clickY = (e.clientY - rect.top) * scaleY;

      const pageElements = textElements.filter(el => el.pageNum === currentPageManual);

      for (const element of pageElements) {
        const rectX = element.x * canvasScale;
        const rectY = (element.viewportHeight - element.y - element.height) * canvasScale;
        const rectWidth = element.width * canvasScale;
        const rectHeight = (element.height + 4) * canvasScale;

        if (clickX >= rectX && clickX <= rectX + rectWidth &&
            clickY >= rectY && clickY <= rectY + rectHeight) {
          // Double-clic = ouvrir l'édition
          setEditingElement(element);
          return;
        }
      }
    };

    // Gérer le survol pour highlight
    const handleCanvasMouseMove = (e) => {
      if (!canvasManualRef.current || activeMode !== 'manual') return;

      const canvas = canvasManualRef.current;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;

      const mouseX = (e.clientX - rect.left) * scaleX;
      const mouseY = (e.clientY - rect.top) * scaleY;

      const pageElements = textElements.filter(el => el.pageNum === currentPageManual);
      let foundHover = null;

      for (const element of pageElements) {
        const rectX = element.x * canvasScale;
        const rectY = (element.viewportHeight - element.y - element.height) * canvasScale;
        const rectWidth = element.width * canvasScale;
        const rectHeight = (element.height + 4) * canvasScale;

        if (mouseX >= rectX && mouseX <= rectX + rectWidth &&
            mouseY >= rectY && mouseY <= rectY + rectHeight) {
          foundHover = element.id;
          break;
        }
      }

      if (foundHover !== hoveredElement) {
        setHoveredElement(foundHover);
      }
    };

    // Basculer la sélection d'un élément
    const toggleElementSelection = (elementId) => {
      setSelectedElements(prev => {
        const newSet = new Set(prev);
        if (newSet.has(elementId)) {
          newSet.delete(elementId);
        } else {
          newSet.add(elementId);
        }
        return newSet;
      });
    };

    // Sauvegarder la modification de texte
    const saveTextEdit = (elementId, newText) => {
      if (newText.trim() === '') {
        // Si le texte est vide, marquer pour suppression
        setSelectedElements(prev => new Set([...prev, elementId]));
        setEditedTexts(prev => {
          const updated = { ...prev };
          delete updated[elementId];
          return updated;
        });
      } else {
        // Sinon, sauvegarder le nouveau texte
        setEditedTexts(prev => ({
          ...prev,
          [elementId]: newText
        }));
        // Retirer de la sélection de suppression si présent
        setSelectedElements(prev => {
          const newSet = new Set(prev);
          newSet.delete(elementId);
          return newSet;
        });
      }
      setEditingElement(null);
    };

    // Annuler l'édition
    const cancelTextEdit = () => {
      setEditingElement(null);
    };

    // Fonction pour supprimer les blocs de texte PDF dans les zones spécifiées
    const removeTextInZones = (content, zones) => {
      // Les blocs de texte PDF sont entre BT et ET
      // Format: BT ... Tm (matrice de transformation avec position) ... Tj ou TJ (texte) ... ET

      let result = content;
      let modified = false;

      // Regex pour trouver les blocs de texte complets
      const btEtRegex = /BT\s*([\s\S]*?)\s*ET/g;
      const blocksToRemove = [];

      let match;
      while ((match = btEtRegex.exec(content)) !== null) {
        const block = match[0];
        const blockContent = match[1];
        const blockStart = match.index;
        const blockEnd = blockStart + block.length;

        // Extraire la position du texte depuis la matrice Tm ou Td
        // Format Tm: a b c d x y Tm (x, y sont les positions)
        // Format Td: x y Td
        let textX = 0, textY = 0;

        const tmMatch = blockContent.match(/([\d.\-]+)\s+([\d.\-]+)\s+([\d.\-]+)\s+([\d.\-]+)\s+([\d.\-]+)\s+([\d.\-]+)\s+Tm/);
        const tdMatch = blockContent.match(/([\d.\-]+)\s+([\d.\-]+)\s+Td/);

        if (tmMatch) {
          textX = parseFloat(tmMatch[5]);
          textY = parseFloat(tmMatch[6]);
        } else if (tdMatch) {
          textX = parseFloat(tdMatch[1]);
          textY = parseFloat(tdMatch[2]);
        }

        console.log(`  Bloc texte trouvé à (${textX.toFixed(1)}, ${textY.toFixed(1)})`);

        // Vérifier si ce bloc de texte est dans une zone à supprimer
        for (const zone of zones) {
          const margin = 5;
          if (textX >= zone.x - margin && textX <= zone.x + zone.width + margin &&
              textY >= zone.y - margin && textY <= zone.y + zone.height + margin) {
            console.log(`  -> DANS LA ZONE! Suppression du bloc.`);
            blocksToRemove.push({ start: blockStart, end: blockEnd, block });
            modified = true;
            break;
          }
        }
      }

      // Supprimer les blocs en ordre inverse pour ne pas décaler les positions
      for (let i = blocksToRemove.length - 1; i >= 0; i--) {
        const { start, end } = blocksToRemove[i];
        result = result.substring(0, start) + result.substring(end);
      }

      return result;
    };

    // Tokenizer PDF content stream - parse les opérateurs et opérandes
    const tokenizePDFContentStream = (contentStream) => {
      const tokens = [];
      let i = 0;
      const len = contentStream.length;

      while (i < len) {
        // Skip whitespace
        while (i < len && /\s/.test(contentStream[i])) {
          i++;
        }
        if (i >= len) break;

        const char = contentStream[i];

        // String littérale (...)
        if (char === '(') {
          let depth = 1;
          let str = '(';
          i++;
          while (i < len && depth > 0) {
            if (contentStream[i] === '\\' && i + 1 < len) {
              str += contentStream[i] + contentStream[i + 1];
              i += 2;
            } else {
              if (contentStream[i] === '(') depth++;
              if (contentStream[i] === ')') depth--;
              str += contentStream[i];
              i++;
            }
          }
          tokens.push({ type: 'string', value: str });
          continue;
        }

        // Hex string <...>
        if (char === '<' && contentStream[i + 1] !== '<') {
          let str = '<';
          i++;
          while (i < len && contentStream[i] !== '>') {
            str += contentStream[i];
            i++;
          }
          str += '>';
          i++;
          tokens.push({ type: 'hexstring', value: str });
          continue;
        }

        // Dict << ... >>
        if (char === '<' && contentStream[i + 1] === '<') {
          let str = '<<';
          i += 2;
          let depth = 1;
          while (i < len && depth > 0) {
            if (contentStream[i] === '<' && contentStream[i + 1] === '<') {
              str += '<<';
              i += 2;
              depth++;
            } else if (contentStream[i] === '>' && contentStream[i + 1] === '>') {
              str += '>>';
              i += 2;
              depth--;
            } else {
              str += contentStream[i];
              i++;
            }
          }
          tokens.push({ type: 'dict', value: str });
          continue;
        }

        // Array [...]
        if (char === '[') {
          let str = '[';
          i++;
          let depth = 1;
          while (i < len && depth > 0) {
            if (contentStream[i] === '[') depth++;
            if (contentStream[i] === ']') depth--;
            str += contentStream[i];
            i++;
          }
          tokens.push({ type: 'array', value: str });
          continue;
        }

        // Name /xxx
        if (char === '/') {
          let str = '/';
          i++;
          while (i < len && /[^\s\[\]<>(){}/%]/.test(contentStream[i])) {
            str += contentStream[i];
            i++;
          }
          tokens.push({ type: 'name', value: str });
          continue;
        }

        // Number ou opérateur
        if (/[0-9.\-+]/.test(char)) {
          let str = '';
          while (i < len && /[0-9.\-+eE]/.test(contentStream[i])) {
            str += contentStream[i];
            i++;
          }
          const num = parseFloat(str);
          if (!isNaN(num)) {
            tokens.push({ type: 'number', value: num, raw: str });
          } else {
            tokens.push({ type: 'operator', value: str });
          }
          continue;
        }

        // Operator (lettres)
        if (/[a-zA-Z*']/.test(char)) {
          let str = '';
          while (i < len && /[a-zA-Z0-9*']/.test(contentStream[i])) {
            str += contentStream[i];
            i++;
          }
          tokens.push({ type: 'operator', value: str });
          continue;
        }

        // Autre caractère (skip)
        i++;
      }

      return tokens;
    };

    // Fonction pour supprimer les opérateurs graphiques dans une zone donnée du content stream
    const removeGraphicsInZone = (contentStream, zones) => {
      // Tokenize le content stream
      const tokens = tokenizePDFContentStream(contentStream);
      const result = [];

      let currentPath = [];
      let pathMinX = Infinity, pathMaxX = -Infinity;
      let pathMinY = Infinity, pathMaxY = -Infinity;
      let graphicsStateStack = [];
      let currentMatrix = [1, 0, 0, 1, 0, 0]; // Identity matrix
      let operandStack = [];

      const applyMatrix = (x, y, matrix) => {
        return [
          matrix[0] * x + matrix[2] * y + matrix[4],
          matrix[1] * x + matrix[3] * y + matrix[5]
        ];
      };

      const multiplyMatrices = (m1, m2) => {
        return [
          m1[0] * m2[0] + m1[2] * m2[1],
          m1[1] * m2[0] + m1[3] * m2[1],
          m1[0] * m2[2] + m1[2] * m2[3],
          m1[1] * m2[2] + m1[3] * m2[3],
          m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
          m1[1] * m2[4] + m1[3] * m2[5] + m1[5]
        ];
      };

      const isInAnyZone = (minX, maxX, minY, maxY) => {
        // Calculer la taille du chemin
        const pathWidth = maxX - minX;
        const pathHeight = maxY - minY;

        for (const zone of zones) {
          const margin = 5;
          const zoneMinX = zone.x - margin;
          const zoneMaxX = zone.x + zone.width + margin;
          const zoneMinY = zone.y - margin;
          const zoneMaxY = zone.y + zone.height + margin;
          const zoneWidth = zone.width + margin * 2;
          const zoneHeight = zone.height + margin * 2;

          // Le chemin doit être ENTIÈREMENT CONTENU dans la zone
          // (ou au moins être de taille similaire et bien positionné)
          const isContained = minX >= zoneMinX && maxX <= zoneMaxX &&
                              minY >= zoneMinY && maxY <= zoneMaxY;

          // Ou le chemin est petit et son centre est dans la zone
          const centerX = (minX + maxX) / 2;
          const centerY = (minY + maxY) / 2;
          const isSmallAndCentered = pathWidth < zoneWidth * 2 &&
                                     pathHeight < zoneHeight * 3 &&
                                     centerX >= zoneMinX && centerX <= zoneMaxX &&
                                     centerY >= zoneMinY && centerY <= zoneMaxY;

          if (isContained || isSmallAndCentered) {
            console.log(`  Chemin dans zone: (${minX.toFixed(1)},${minY.toFixed(1)})-(${maxX.toFixed(1)},${maxY.toFixed(1)}) taille ${pathWidth.toFixed(1)}x${pathHeight.toFixed(1)}`);
            return true;
          }
        }
        return false;
      };

      const updatePathBounds = (x, y) => {
        const [tx, ty] = applyMatrix(x, y, currentMatrix);
        pathMinX = Math.min(pathMinX, tx);
        pathMaxX = Math.max(pathMaxX, tx);
        pathMinY = Math.min(pathMinY, ty);
        pathMaxY = Math.max(pathMaxY, ty);
      };

      const resetPathBounds = () => {
        pathMinX = Infinity;
        pathMaxX = -Infinity;
        pathMinY = Infinity;
        pathMaxY = -Infinity;
      };

      const flushOperands = () => {
        for (const op of operandStack) {
          if (op.type === 'number') {
            result.push(op.raw || op.value.toString());
          } else {
            result.push(op.value);
          }
        }
        operandStack = [];
      };

      const flushPath = (include) => {
        if (include) {
          for (const item of currentPath) {
            result.push(item);
          }
        }
        currentPath = [];
        resetPathBounds();
      };

      // Path operators that end a path
      const pathEndOps = ['S', 's', 'f', 'F', 'f*', 'F*', 'B', 'b', 'B*', 'b*', 'n'];
      // Path construction operators
      const pathOps = ['m', 'l', 'c', 'v', 'y', 'h', 're'];

      let inPath = false;

      for (const token of tokens) {
        if (token.type !== 'operator') {
          operandStack.push(token);
          continue;
        }

        const op = token.value;

        // Graphics state save/restore
        if (op === 'q') {
          if (inPath) {
            currentPath.push('q');
          } else {
            flushOperands();
            result.push('q');
          }
          graphicsStateStack.push([...currentMatrix]);
          continue;
        }

        if (op === 'Q') {
          if (inPath) {
            currentPath.push('Q');
          } else {
            flushOperands();
            result.push('Q');
          }
          if (graphicsStateStack.length > 0) {
            currentMatrix = graphicsStateStack.pop();
          }
          continue;
        }

        // Transformation matrix
        if (op === 'cm' && operandStack.length >= 6) {
          const nums = operandStack.slice(-6).map(t => t.type === 'number' ? t.value : parseFloat(t.value));
          operandStack = operandStack.slice(0, -6);
          const newMatrix = nums;
          currentMatrix = multiplyMatrices(currentMatrix, newMatrix);
          flushOperands();
          result.push(nums.map(n => n.toString()).join(' ') + ' cm');
          continue;
        }

        // Path start: moveto
        if (op === 'm' && operandStack.length >= 2) {
          if (inPath) {
            // Nouveau sous-chemin
          } else {
            inPath = true;
            resetPathBounds();
          }
          const y = operandStack.pop();
          const x = operandStack.pop();
          const xVal = x.type === 'number' ? x.value : parseFloat(x.value);
          const yVal = y.type === 'number' ? y.value : parseFloat(y.value);
          updatePathBounds(xVal, yVal);
          flushOperands();
          currentPath.push(`${x.raw || xVal} ${y.raw || yVal} m`);
          continue;
        }

        // Line to
        if (op === 'l' && operandStack.length >= 2) {
          const y = operandStack.pop();
          const x = operandStack.pop();
          const xVal = x.type === 'number' ? x.value : parseFloat(x.value);
          const yVal = y.type === 'number' ? y.value : parseFloat(y.value);
          updatePathBounds(xVal, yVal);
          flushOperands();
          currentPath.push(`${x.raw || xVal} ${y.raw || yVal} l`);
          continue;
        }

        // Curve to (cubic Bézier)
        if (op === 'c' && operandStack.length >= 6) {
          const y3 = operandStack.pop();
          const x3 = operandStack.pop();
          const y2 = operandStack.pop();
          const x2 = operandStack.pop();
          const y1 = operandStack.pop();
          const x1 = operandStack.pop();
          updatePathBounds(x1.value, y1.value);
          updatePathBounds(x2.value, y2.value);
          updatePathBounds(x3.value, y3.value);
          flushOperands();
          currentPath.push(`${x1.raw || x1.value} ${y1.raw || y1.value} ${x2.raw || x2.value} ${y2.raw || y2.value} ${x3.raw || x3.value} ${y3.raw || y3.value} c`);
          continue;
        }

        // Curve variants v, y
        if ((op === 'v' || op === 'y') && operandStack.length >= 4) {
          const y2 = operandStack.pop();
          const x2 = operandStack.pop();
          const y1 = operandStack.pop();
          const x1 = operandStack.pop();
          updatePathBounds(x1.value, y1.value);
          updatePathBounds(x2.value, y2.value);
          flushOperands();
          currentPath.push(`${x1.raw || x1.value} ${y1.raw || y1.value} ${x2.raw || x2.value} ${y2.raw || y2.value} ${op}`);
          continue;
        }

        // Rectangle
        if (op === 're' && operandStack.length >= 4) {
          const h = operandStack.pop();
          const w = operandStack.pop();
          const y = operandStack.pop();
          const x = operandStack.pop();
          const xVal = x.type === 'number' ? x.value : parseFloat(x.value);
          const yVal = y.type === 'number' ? y.value : parseFloat(y.value);
          const wVal = w.type === 'number' ? w.value : parseFloat(w.value);
          const hVal = h.type === 'number' ? h.value : parseFloat(h.value);

          if (!inPath) {
            inPath = true;
            resetPathBounds();
          }
          updatePathBounds(xVal, yVal);
          updatePathBounds(xVal + wVal, yVal + hVal);
          flushOperands();
          currentPath.push(`${x.raw || xVal} ${y.raw || yVal} ${w.raw || wVal} ${h.raw || hVal} re`);
          continue;
        }

        // Close path
        if (op === 'h') {
          flushOperands();
          currentPath.push('h');
          continue;
        }

        // Path ending operators
        if (pathEndOps.includes(op)) {
          flushOperands();

          if (inPath && isInAnyZone(pathMinX, pathMaxX, pathMinY, pathMaxY)) {
            console.log(`Suppression chemin: (${pathMinX.toFixed(1)}, ${pathMinY.toFixed(1)}) - (${pathMaxX.toFixed(1)}, ${pathMaxY.toFixed(1)})`);
            // Ne pas inclure le chemin ni l'opérateur de fin
            currentPath = [];
          } else {
            // Inclure le chemin et l'opérateur de fin
            flushPath(true);
            result.push(op);
          }

          inPath = false;
          resetPathBounds();
          continue;
        }

        // Autres opérateurs - flush path si en cours puis ajouter
        if (inPath) {
          flushPath(true);
          inPath = false;
        }

        flushOperands();
        // Reconstruire la ligne avec les opérandes
        const opLine = operandStack.map(t => t.raw || t.value).join(' ');
        operandStack = [];
        result.push(op);
      }

      // Flush remaining
      flushOperands();
      if (inPath) {
        flushPath(true);
      }

      return result.join('\n');
    };

    // Appliquer toutes les modifications en mode manuel - VRAIE SUPPRESSION
    const applyManualChanges = async () => {
      console.log('=== DÉBUT SUPPRESSION RÉELLE ===');

      if (!originalArrayBuffer) {
        showStatus('Erreur: Aucun fichier PDF chargé', 'error');
        return;
      }

      if (selectedElements.size === 0 && Object.keys(editedTexts).length === 0) {
        showStatus('Aucune modification à appliquer', 'error');
        return;
      }

      setIsProcessing(true);

      try {
        // Charger pako pour la décompression/compression
        if (!window.pako) {
          await new Promise((resolve) => {
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pako/2.1.0/pako.min.js';
            script.onload = resolve;
            document.head.appendChild(script);
          });
        }

        // Récupérer les éléments à supprimer
        const selectedArray = Array.from(selectedElements);
        const elementsToRemove = selectedArray.map(id => {
          return textElements.find(e => e.id === id);
        }).filter(Boolean);

        console.log('Éléments à supprimer:', elementsToRemove.length);

        // Zones à supprimer
        const zones = elementsToRemove.map(e => ({
          x: e.x,
          y: e.y,
          width: e.width,
          height: e.height,
          text: e.text
        }));

        console.log('Zones:', zones);

        // Lire le PDF comme bytes
        const pdfBytes = new Uint8Array(originalArrayBuffer.slice(0));

        console.log('Taille PDF:', pdfBytes.length, 'bytes');

        // Fonction helper pour chercher une séquence de bytes
        const findBytes = (needle, start = 0) => {
          const needleBytes = typeof needle === 'string'
            ? new Uint8Array(needle.split('').map(c => c.charCodeAt(0)))
            : needle;
          outer: for (let i = start; i <= pdfBytes.length - needleBytes.length; i++) {
            for (let j = 0; j < needleBytes.length; j++) {
              if (pdfBytes[i + j] !== needleBytes[j]) continue outer;
            }
            return i;
          }
          return -1;
        };

        // Fonction helper pour extraire une string à partir d'une position (latin1)
        const extractString = (start, len) => {
          let str = '';
          for (let i = 0; i < len && start + i < pdfBytes.length; i++) {
            str += String.fromCharCode(pdfBytes[start + i]);
          }
          return str;
        };

        // Parser le PDF pour trouver les objets stream
        const objects = [];
        let searchPos = 0;

        while (true) {
          // Chercher "stream" suivi de \r\n ou \n
          const streamPos = findBytes('stream', searchPos);
          if (streamPos === -1) break;

          // Vérifier que c'est suivi de \r\n ou \n
          const afterStream = pdfBytes[streamPos + 6];
          if (afterStream !== 13 && afterStream !== 10) {
            searchPos = streamPos + 1;
            continue;
          }

          // Trouver le début des données
          let dataStart = streamPos + 6;
          if (pdfBytes[dataStart] === 13) dataStart++; // \r
          if (pdfBytes[dataStart] === 10) dataStart++; // \n

          // Chercher en arrière pour le dictionnaire et l'objet
          // Extraire les 2000 bytes avant "stream" pour analyser
          const headerStart = Math.max(0, streamPos - 2000);
          const headerStr = extractString(headerStart, streamPos - headerStart);

          // Trouver le numéro d'objet
          const objMatch = headerStr.match(/(\d+)\s+(\d+)\s+obj[\s\S]*$/);
          if (!objMatch) {
            searchPos = streamPos + 1;
            continue;
          }

          const objNum = parseInt(objMatch[1]);
          const genNum = parseInt(objMatch[2]);

          // Extraire le dictionnaire
          const dictMatch = headerStr.match(/<<([\s\S]*)>>\s*$/);
          if (!dictMatch) {
            searchPos = streamPos + 1;
            continue;
          }

          const dict = dictMatch[1];

          // Extraire la longueur
          let streamLength;
          const lengthMatch = dict.match(/\/Length\s+(\d+)(?!\s+\d+\s+R)/);

          if (lengthMatch) {
            streamLength = parseInt(lengthMatch[1]);
          } else {
            // Chercher endstream pour calculer la longueur
            const endstreamPos = findBytes('endstream', dataStart);
            if (endstreamPos === -1) {
              searchPos = streamPos + 1;
              continue;
            }
            // Reculer pour ignorer \r\n
            let endPos = endstreamPos;
            while (endPos > dataStart && (pdfBytes[endPos - 1] === 10 || pdfBytes[endPos - 1] === 13)) {
              endPos--;
            }
            streamLength = endPos - dataStart;
          }

          // Extraire les bytes du stream directement depuis le tableau original
          const streamBytes = pdfBytes.slice(dataStart, dataStart + streamLength);

          console.log(`Objet ${objNum}: Length=${streamLength}, compressed=${dict.includes('/FlateDecode')}, premiers bytes: ${Array.from(streamBytes.slice(0, 4)).map(b => b.toString(16).padStart(2, '0')).join(' ')}`);

          // Trouver endobj
          const endstreamPos = dataStart + streamLength;
          const endObjPos = findBytes('endobj', endstreamPos);
          if (endObjPos === -1) {
            searchPos = streamPos + 1;
            continue;
          }

          // Calculer la position de début de l'objet
          const objStartInHeader = headerStr.lastIndexOf(objMatch[1] + ' ' + objMatch[2] + ' obj');
          const objStartPos = headerStart + objStartInHeader;

          objects.push({
            objNum,
            genNum,
            dict,
            streamBytes,
            streamLength,
            objStartPos,
            objEndPos: endObjPos + 6,
            dataStart
          });

          searchPos = endObjPos + 6;
        }

        console.log(`Trouvé ${objects.length} objets avec stream`);

        // Convertir en string pour les modifications (latin1 préserve les bytes)
        const pdfString = new TextDecoder('latin1').decode(pdfBytes);
        let modifiedPdfString = pdfString;
        let totalModified = 0;
        let offset = 0;

        for (const obj of objects) {
          // Vérifier si c'est un content stream (pas une image, pas une font)
          const dictLower = obj.dict.toLowerCase();
          if (dictLower.includes('/image') || dictLower.includes('/xobject') && dictLower.includes('/image')) {
            continue;
          }

          // Décompresser le stream
          let decompressed;
          const isCompressed = obj.dict.includes('/FlateDecode');

          try {
            if (isCompressed) {
              // Vérifier que pako est chargé
              if (!window.pako) {
                console.log('ERREUR: pako non chargé!');
                continue;
              }

              // Les données commencent par 78 da = zlib header
              // Utiliser inflate avec l'option to:'string' ou décoder manuellement
              try {
                const inflated = window.pako.inflate(obj.streamBytes);
                decompressed = new TextDecoder('latin1').decode(inflated);
                console.log(`Objet ${obj.objNum}: décompressé OK, ${decompressed.length} chars`);

                // Vérifier si le stream contient du VRAI texte (opérateurs BT/ET, Tj, TJ)
                if (decompressed.includes('BT') && (decompressed.includes('Tj') || decompressed.includes('TJ'))) {
                  console.log(`  -> Contient du VRAI TEXTE PDF!`);
                  const textMatch = decompressed.match(/BT[\s\S]{0,300}/);
                  if (textMatch) console.log(`  Extrait texte:`, textMatch[0].substring(0, 200));
                }
              } catch (e1) {
                console.log(`Objet ${obj.objNum}: erreur inflate:`, e1.message || e1);
                // Essayer avec des options différentes
                try {
                  const inflated = window.pako.inflate(obj.streamBytes, { raw: false });
                  decompressed = new TextDecoder('latin1').decode(inflated);
                  console.log(`Objet ${obj.objNum}: décompressé avec raw:false, ${decompressed.length} chars`);
                } catch (e2) {
                  console.log(`Objet ${obj.objNum}: échec total`);
                  console.log(`  Taille bytes:`, obj.streamBytes.length);
                  console.log(`  Premiers bytes:`, Array.from(obj.streamBytes.slice(0, 20)).map(b => b.toString(16).padStart(2, '0')).join(' '));
                  console.log(`  Derniers bytes:`, Array.from(obj.streamBytes.slice(-10)).map(b => b.toString(16).padStart(2, '0')).join(' '));
                  continue;
                }
              }
            } else {
              decompressed = new TextDecoder('latin1').decode(obj.streamBytes);
              console.log(`Objet ${obj.objNum}: non compressé, ${decompressed.length} chars`);
            }
          } catch (e) {
            console.log(`Objet ${obj.objNum}: exception décompression - ${e.message}`);
            continue;
          }

          // Vérifier le type de contenu
          const hasGraphics = decompressed.match(/[\d.\-]+\s+[\d.\-]+\s+m/);
          const hasText = decompressed.includes('BT') && (decompressed.includes('Tj') || decompressed.includes('TJ'));

          if (!hasGraphics && !hasText) {
            continue;
          }

          console.log(`Objet ${obj.objNum}: ${hasGraphics ? 'GRAPHIQUE' : ''} ${hasText ? 'TEXTE' : ''}, ${decompressed.length} chars`);

          let modifiedContent = decompressed;

          // Si c'est du VRAI TEXTE, on peut le supprimer proprement
          if (hasText) {
            console.log(`Tentative suppression de texte dans objet ${obj.objNum}`);
            // Chercher et supprimer les blocs de texte dans les zones
            modifiedContent = removeTextInZones(decompressed, zones);
          }

          // NE PAS toucher aux graphiques purs - seulement le texte
          // Les courbes vectorielles sont le dessin technique, pas le texte
          if (hasGraphics && !hasText) {
            // Ne rien faire - garder le contenu original
            continue;
          }

          if (modifiedContent.length !== decompressed.length) {
            console.log(`Objet ${obj.objNum} MODIFIÉ: ${decompressed.length} -> ${modifiedContent.length} chars`);
            totalModified++;

            // Recompresser
            const newBytes = new Uint8Array(modifiedContent.split('').map(c => c.charCodeAt(0)));
            const compressed = window.pako.deflate(newBytes);
            const newStreamData = new TextDecoder('latin1').decode(compressed);

            // Reconstruire l'objet avec le nouveau stream et la nouvelle longueur
            const newDict = obj.dict.replace(/\/Length\s+\d+/, `/Length ${compressed.length}`);
            const newObjContent = `${obj.objNum} ${obj.genNum} obj\n<<${newDict}>>\nstream\n${newStreamData}\nendstream\nendobj`;

            // Calculer les positions ajustées
            const adjustedStart = obj.objStartPos + offset;
            const adjustedEnd = obj.objEndPos + offset;

            modifiedPdfString = modifiedPdfString.substring(0, adjustedStart) +
                                newObjContent +
                                modifiedPdfString.substring(adjustedEnd);

            offset += newObjContent.length - (obj.objEndPos - obj.objStartPos);
          }
        }

        console.log(`Total objets modifiés: ${totalModified}`);

        let finalPdfBytes;

        if (totalModified > 0) {
          // Convertir en bytes
          finalPdfBytes = new Uint8Array(modifiedPdfString.split('').map(c => c.charCodeAt(0)));
          console.log('PDF modifié avec suppression réelle!');
        } else {
          console.log('Aucun chemin trouvé dans les zones - vérification des coordonnées...');

          // Afficher les bounding boxes de tous les chemins trouvés pour debug
          for (const obj of objects) {
            const dictLower = obj.dict.toLowerCase();
            if (dictLower.includes('/image')) continue;

            let decompressed;
            try {
              if (obj.dict.includes('/FlateDecode')) {
                decompressed = new TextDecoder('latin1').decode(window.pako.inflate(obj.streamBytes));
              } else {
                decompressed = new TextDecoder('latin1').decode(obj.streamBytes);
              }
            } catch (e) { continue; }

            if (!decompressed.match(/[\d.\-]+\s+[\d.\-]+\s+m/)) continue;

            // Extraire les bounding boxes des chemins
            const pathBounds = [];
            const pathRegex = /([\d.\-]+)\s+([\d.\-]+)\s+m([\s\S]*?)([SsfFBbn])\b/g;
            let pm;
            while ((pm = pathRegex.exec(decompressed)) !== null) {
              let minX = parseFloat(pm[1]), maxX = minX;
              let minY = parseFloat(pm[2]), maxY = minY;

              // Parser les coords dans le chemin
              const coords = pm[3].match(/([\d.\-]+)\s+([\d.\-]+)/g) || [];
              for (const coord of coords) {
                const [x, y] = coord.split(/\s+/).map(parseFloat);
                if (!isNaN(x) && !isNaN(y)) {
                  minX = Math.min(minX, x);
                  maxX = Math.max(maxX, x);
                  minY = Math.min(minY, y);
                  maxY = Math.max(maxY, y);
                }
              }

              if (maxX - minX < 500 && maxY - minY < 100) { // Filtrer les gros chemins
                pathBounds.push({ minX, maxX, minY, maxY });
              }
            }

            // Chercher des chemins proches de y=9.43 (position du texte SolidWorks)
            const nearText = pathBounds.filter(p => p.minY < 30 && p.maxY < 30);
            if (nearText.length > 0) {
              console.log(`Objet ${obj.objNum} - chemins près de y=9:`, nearText.slice(0, 5));
            }
          }

          showStatus('Aucun chemin vectoriel trouvé aux coordonnées indiquées. Voir console pour debug.', 'error');
          setIsProcessing(false);
          return;
        }

        const blob = new Blob([finalPdfBytes], { type: 'application/pdf' });
        setProcessedPdfBlob(blob);

        await new Promise(resolve => setTimeout(resolve, 100));

        const loadingTask = window.pdfjsLib.getDocument({
          data: finalPdfBytes.slice(0),
          cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@2.11.338/cmaps/',
          cMapPacked: true,
        });
        const processedPdf = await loadingTask.promise;
        setProcessedPdfDoc(processedPdf);

        showStatus(`${elementsToRemove.length} élément(s) traité(s). Téléchargez pour vérifier.`, 'success');

        // Réinitialiser les sélections
        setSelectedElements(new Set());
        setEditedTexts({});

      } catch (error) {
        console.error('Erreur:', error);
        showStatus('Erreur: ' + error.message, 'error');
      }

      setIsProcessing(false);
    };

    const renderPage = async (pdf, pageNum, canvas, applyMask = false) => {
      if (!pdf || !canvas) return;

      try {
        const page = await pdf.getPage(pageNum);
        const context = canvas.getContext('2d');
        const scale = 1.5;
        const viewport = page.getViewport({ scale });

        canvas.height = viewport.height;
        canvas.width = viewport.width;

        await page.render({
          canvasContext: context,
          viewport: viewport
        }).promise;

        if (applyMask) {
          const maskHeight = 80 * scale;
          context.fillStyle = 'white';
          context.fillRect(0, canvas.height - maskHeight, canvas.width, maskHeight);
          context.strokeStyle = 'black';
          context.lineWidth = 1;
          context.beginPath();
          context.moveTo(0, canvas.height - maskHeight);
          context.lineTo(canvas.width, canvas.height - maskHeight);
          context.stroke();
        }
      } catch (error) {
        console.error('Erreur rendu page:', error);
      }
    };

    const processPDF = async (pdf, file) => {
      try {
        const arrayBuffer = await file.arrayBuffer();

        // Charger pdf-lib si pas déjà chargé
        if (!window.PDFLib) {
          await new Promise((resolve) => {
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js';
            script.onload = resolve;
            document.head.appendChild(script);
          });
        }

        const { PDFDocument, rgb } = window.PDFLib;

        // Textes à rechercher
        const targetTexts = [
          "Produit d'éducation SOLIDWORKS – A titre éducatif uniquement.",
          "Produit d'éducation SOLIDWORKS",
          "A titre éducatif uniquement"
        ];

        // Pour chaque page, trouver la position Y du texte éducatif avec PDF.js
        const textPositions = [];

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          const page = await pdf.getPage(pageNum);
          const textContent = await page.getTextContent();

          // Parcourir tous les items de texte pour trouver le texte éducatif
          for (let i = 0; i < textContent.items.length; i++) {
            const item = textContent.items[i];
            const text = item.str;

            // Vérifier si c'est le texte éducatif SOLIDWORKS
            const isEducationalText =
              text.includes('Produit') ||
              text.includes('éducation') ||
              text.includes('SOLIDWORKS') ||
              text.includes('éducatif') ||
              text.includes('uniquement');

            if (isEducationalText && text.length > 3) {
              const transform = item.transform;
              const y = transform[5];

              console.log(`Trouvé "${text}" à la page ${pageNum}, Y=${y}`);

              // Ajouter cette position si pas déjà présente pour cette page
              const existing = textPositions.find(p => p.pageNum === pageNum);
              if (!existing) {
                textPositions.push({
                  pageNum,
                  y: y
                });
              }
              break; // On a trouvé le texte sur cette page
            }
          }
        }

        console.log(`Trouvé du texte éducatif sur ${textPositions.length} page(s)`);

        // Charger le PDF avec pdf-lib
        const pdfDoc = await PDFDocument.load(arrayBuffer);
        const pages = pdfDoc.getPages();

        // Dessiner un rectangle blanc sur toute la largeur à la position du texte
        for (const pos of textPositions) {
          const page = pages[pos.pageNum - 1];
          const { width: pageWidth } = page.getSize();

          // Rectangle sur toute la largeur, hauteur de 24 pixels
          const rectHeight = 24;

          page.drawRectangle({
            x: 0,
            y: pos.y - 4, // Légèrement en dessous pour bien couvrir
            width: pageWidth,
            height: rectHeight,
            color: rgb(1, 1, 1), // Blanc
            borderWidth: 0,
          });

          console.log(`Rectangle blanc dessiné sur page ${pos.pageNum}: x=0, y=${pos.y - 4}, largeur=${pageWidth}, hauteur=${rectHeight}`);
        }

        // Sauvegarder le PDF modifié
        const modifiedPdfBytes = await pdfDoc.save();
        const blob = new Blob([modifiedPdfBytes], { type: 'application/pdf' });
        setProcessedPdfBlob(blob);

        if (textPositions.length > 0) {
          showStatus(`${textPositions.length} élément(s) de texte éducatif supprimé(s) avec succès!`, 'success');
        } else {
          showStatus('Aucun texte éducatif trouvé. Le PDF est peut-être déjà nettoyé.', 'error');
        }

        // Charger le PDF traité pour l'aperçu
        const loadingTask = window.pdfjsLib.getDocument({
          data: modifiedPdfBytes,
          cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@2.11.338/cmaps/',
          cMapPacked: true,
        });
        const processedPdf = await loadingTask.promise;
        setProcessedPdfDoc(processedPdf);

      } catch (error) {
        console.error('Erreur traitement PDF:', error);
        showStatus('Erreur lors du traitement: ' + error.message, 'error');
      }
    };

    const handlePageChange = async (type, direction) => {
      if (type === 'original') {
        const newPage = direction === 'next' ? currentPageOriginal + 1 : currentPageOriginal - 1;
        if (newPage >= 1 && newPage <= totalPages) {
          setCurrentPageOriginal(newPage);
          await renderPage(originalPdfDoc, newPage, canvasOriginalRef.current, false);
        }
      } else {
        const newPage = direction === 'next' ? currentPageProcessed + 1 : currentPageProcessed - 1;
        if (newPage >= 1 && newPage <= totalPages) {
          setCurrentPageProcessed(newPage);
          await renderPage(processedPdfDoc, newPage, canvasProcessedRef.current, false);
        }
      }
    };

    const handleSave = () => {
      if (processedPdfBlob && currentFile) {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(processedPdfBlob);
        link.download = currentFile.name;
        link.click();
        showStatus(`Fichier "${currentFile.name}" enregistré avec succès!`, 'success');
      }
    };

    const handleDownloadCopy = () => {
      if (processedPdfBlob && currentFile) {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(processedPdfBlob);
        const nameWithoutExt = currentFile.name.replace('.pdf', '');
        link.download = `${nameWithoutExt}_nettoye.pdf`;
        link.click();
        showStatus('Copie téléchargée avec succès!', 'success');
      }
    };

    const handleReset = () => {
      setCurrentFile(null);
      setOriginalPdfDoc(null);
      setOriginalArrayBuffer(null);
      setProcessedPdfBlob(null);
      setProcessedPdfDoc(null);
      setCurrentPageOriginal(1);
      setCurrentPageProcessed(1);
      setCurrentPageManual(1);
      setTotalPages(0);
      setShowPreview(false);
      setStatusMessage({ text: '', type: '' });
      setTextElements([]);
      setSelectedElements(new Set());
      setEditedTexts({});
      setEditingElement(null);
      setHoveredElement(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    };

    // Changer de mode (réinitialise le fichier)
    const handleModeChange = (mode) => {
      handleReset();
      setActiveMode(mode);
    };

    // Gérer le changement de page en mode manuel
    const handleManualPageChange = (direction) => {
      const newPage = direction === 'next' ? currentPageManual + 1 : currentPageManual - 1;
      if (newPage >= 1 && newPage <= totalPages) {
        setCurrentPageManual(newPage);
      }
    };

    // Composant Modal d'édition de texte
    const TextEditModal = () => {
      const [editText, setEditText] = useState(
        editedTexts[editingElement?.id] || editingElement?.text || ''
      );

      if (!editingElement) return null;

      return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 max-w-lg w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Modifier le texte
            </h3>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Texte original :
              </label>
              <div className="p-3 bg-gray-100 rounded-lg text-gray-600 text-sm">
                {editingElement.text}
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nouveau texte :
              </label>
              <input
                type="text"
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Laissez vide pour supprimer"
                autoFocus
              />
              <p className="text-xs text-gray-500 mt-1">
                Laissez le champ vide pour supprimer le texte
              </p>
            </div>

            <div className="flex justify-end space-x-3">
              <button
                onClick={cancelTextEdit}
                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={() => saveTextEdit(editingElement.id, editText)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      );
    };

    return (
      <div className="space-y-6">
        {/* Modal d'édition */}
        <TextEditModal />

        {/* En-tête */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-3 bg-blue-100 rounded-xl">
              <FileText className="h-8 w-8 text-blue-600" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Nettoyeur PDF</h1>
              <p className="text-gray-600">
                {activeMode === 'auto'
                  ? "Supprimez automatiquement le texte d'éducation SolidWorks"
                  : "Sélectionnez et modifiez les éléments de texte de vos PDF"}
              </p>
            </div>
          </div>
        </div>

        {/* Onglets de mode */}
        <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg w-fit">
          <button
            onClick={() => handleModeChange('auto')}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              activeMode === 'auto'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <span className="flex items-center space-x-2">
              <Zap className="h-4 w-4" />
              <span>Auto SolidWorks</span>
            </span>
          </button>
          <button
            onClick={() => handleModeChange('manual')}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              activeMode === 'manual'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <span className="flex items-center space-x-2">
              <Edit3 className="h-4 w-4" />
              <span>Édition manuelle</span>
            </span>
          </button>
        </div>

        {/* Message de statut */}
        {statusMessage.text && (
          <div className={`p-4 rounded-lg ${
            statusMessage.type === 'success'
              ? 'bg-green-100 text-green-800 border border-green-200'
              : 'bg-red-100 text-red-800 border border-red-200'
          }`}>
            {statusMessage.text}
          </div>
        )}

        {/* Instructions pour le mode manuel */}
        {activeMode === 'manual' && !showPreview && !isProcessing && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h4 className="font-semibold text-blue-800 mb-2">Mode édition manuelle</h4>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• <strong>Clic simple</strong> sur un texte : le marque pour suppression (rouge)</li>
              <li>• <strong>Double-clic</strong> sur un texte : ouvre l'éditeur pour modifier le contenu</li>
              <li>• <strong>Survol</strong> : met en surbrillance l'élément (bleu)</li>
              <li>• Les modifications (orange) et suppressions (rouge) sont appliquées en un clic</li>
            </ul>
          </div>
        )}

        {/* Zone de téléchargement */}
        {!showPreview && !isProcessing && (
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border-3 border-dashed rounded-xl p-12 text-center cursor-pointer transition-all ${
              isDragOver
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-300 bg-gray-50 hover:border-blue-400 hover:bg-blue-50'
            }`}
            style={{ borderWidth: '3px' }}
          >
            <Upload className="h-16 w-16 text-blue-500 mx-auto mb-4" />
            <p className="text-xl text-gray-700 mb-2">Glissez votre fichier PDF ici</p>
            <p className="text-gray-500">ou cliquez pour sélectionner un fichier</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>
        )}

        {/* Indicateur de traitement */}
        {isProcessing && (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Traitement en cours...</p>
          </div>
        )}

        {/* Aperçu MODE AUTO */}
        {showPreview && activeMode === 'auto' && (
          <div className="space-y-6">
            {/* Info fichier */}
            <div className="bg-blue-50 rounded-xl p-4 flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <FileText className="h-10 w-10 text-blue-600" />
                <div>
                  <h3 className="font-semibold text-gray-900">{currentFile?.name}</h3>
                  <p className="text-sm text-gray-600">
                    Taille: {currentFile ? (currentFile.size / 1024).toFixed(2) : 0} KB • {totalPages} page(s)
                  </p>
                </div>
              </div>
            </div>

            {/* Aperçus côte à côte */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Original */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
                <h3 className="font-semibold text-gray-700 mb-4 flex items-center">
                  <span className="w-3 h-3 bg-gray-400 rounded-full mr-2"></span>
                  Aperçu original
                </h3>
                <div className="bg-gray-100 rounded-lg p-2 overflow-auto" style={{ maxHeight: '500px' }}>
                  <canvas ref={canvasOriginalRef} className="w-full border border-gray-300 rounded bg-white" />
                </div>
                <div className="flex items-center justify-center space-x-4 mt-4">
                  <button
                    onClick={() => handlePageChange('original', 'prev')}
                    disabled={currentPageOriginal <= 1}
                    className="px-3 py-1 bg-gray-100 hover:bg-gray-200 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <span className="text-sm text-gray-600">
                    Page {currentPageOriginal} / {totalPages}
                  </span>
                  <button
                    onClick={() => handlePageChange('original', 'next')}
                    disabled={currentPageOriginal >= totalPages}
                    className="px-3 py-1 bg-gray-100 hover:bg-gray-200 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Traité */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
                <h3 className="font-semibold text-gray-700 mb-4 flex items-center">
                  <span className="w-3 h-3 bg-green-500 rounded-full mr-2"></span>
                  Aperçu nettoyé
                </h3>
                <div className="bg-gray-100 rounded-lg p-2 overflow-auto" style={{ maxHeight: '500px' }}>
                  <canvas ref={canvasProcessedRef} className="w-full border border-gray-300 rounded bg-white" />
                </div>
                <div className="flex items-center justify-center space-x-4 mt-4">
                  <button
                    onClick={() => handlePageChange('processed', 'prev')}
                    disabled={currentPageProcessed <= 1}
                    className="px-3 py-1 bg-gray-100 hover:bg-gray-200 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <span className="text-sm text-gray-600">
                    Page {currentPageProcessed} / {totalPages}
                  </span>
                  <button
                    onClick={() => handlePageChange('processed', 'next')}
                    disabled={currentPageProcessed >= totalPages}
                    className="px-3 py-1 bg-gray-100 hover:bg-gray-200 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Boutons d'action */}
            <div className="flex flex-wrap justify-center gap-4">
              <button
                onClick={handleSave}
                className="px-6 py-3 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition-colors flex items-center space-x-2"
              >
                <Save className="h-5 w-5" />
                <span>Enregistrer (écraser l'original)</span>
              </button>
              <button
                onClick={handleDownloadCopy}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors flex items-center space-x-2"
              >
                <Download className="h-5 w-5" />
                <span>Télécharger une copie</span>
              </button>
              <button
                onClick={handleReset}
                className="px-6 py-3 bg-gray-500 hover:bg-gray-600 text-white font-medium rounded-lg transition-colors flex items-center space-x-2"
              >
                <X className="h-5 w-5" />
                <span>Nouveau fichier</span>
              </button>
            </div>
          </div>
        )}

        {/* Aperçu MODE MANUEL */}
        {showPreview && activeMode === 'manual' && (
          <div className="space-y-6">
            {/* Info fichier + compteurs */}
            <div className="bg-blue-50 rounded-xl p-4">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center space-x-4">
                  <FileText className="h-10 w-10 text-blue-600" />
                  <div>
                    <h3 className="font-semibold text-gray-900">{currentFile?.name}</h3>
                    <p className="text-sm text-gray-600">
                      {totalPages} page(s) • {textElements.length} éléments de texte détectés
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  {selectedElements.size > 0 && (
                    <span className="px-3 py-1 bg-red-100 text-red-700 rounded-full text-sm font-medium">
                      {selectedElements.size} à supprimer
                    </span>
                  )}
                  {Object.keys(editedTexts).length > 0 && (
                    <span className="px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-sm font-medium">
                      {Object.keys(editedTexts).length} modifié(s)
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Légende */}
            <div className="flex items-center space-x-6 text-sm">
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 bg-blue-200 border-2 border-blue-500 rounded"></div>
                <span className="text-gray-600">Survol</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 bg-red-200 border-2 border-red-500 rounded"></div>
                <span className="text-gray-600">À supprimer (clic)</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 bg-orange-200 border-2 border-orange-500 rounded"></div>
                <span className="text-gray-600">Modifié (double-clic)</span>
              </div>
            </div>

            {/* Canvas interactif */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <h3 className="font-semibold text-gray-700 mb-4 flex items-center justify-between">
                <span className="flex items-center">
                  <span className="w-3 h-3 bg-blue-500 rounded-full mr-2"></span>
                  Sélectionnez les éléments à modifier
                </span>
                <span className="text-sm font-normal text-gray-500">
                  Page {currentPageManual} sur {totalPages}
                </span>
              </h3>

              <div className="bg-gray-100 rounded-lg p-2 overflow-auto" style={{ maxHeight: '600px' }}>
                <canvas
                  ref={canvasManualRef}
                  className="border border-gray-300 rounded bg-white cursor-crosshair"
                  onClick={handleCanvasClick}
                  onDoubleClick={handleCanvasDoubleClick}
                  onMouseMove={handleCanvasMouseMove}
                  onMouseLeave={() => setHoveredElement(null)}
                />
              </div>

              {/* Navigation des pages */}
              <div className="flex items-center justify-center space-x-4 mt-4">
                <button
                  onClick={() => handleManualPageChange('prev')}
                  disabled={currentPageManual <= 1}
                  className="px-3 py-1 bg-gray-100 hover:bg-gray-200 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <span className="text-sm text-gray-600">
                  Page {currentPageManual} / {totalPages}
                </span>
                <button
                  onClick={() => handleManualPageChange('next')}
                  disabled={currentPageManual >= totalPages}
                  className="px-3 py-1 bg-gray-100 hover:bg-gray-200 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Liste des éléments de la page courante (optionnel - pour référence) */}
            {textElements.filter(el => el.pageNum === currentPageManual).length > 0 && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
                <h4 className="font-semibold text-gray-700 mb-3">
                  Éléments de texte sur cette page ({textElements.filter(el => el.pageNum === currentPageManual).length})
                </h4>
                <div className="max-h-48 overflow-y-auto space-y-2">
                  {textElements
                    .filter(el => el.pageNum === currentPageManual)
                    .map(element => {
                      const isSelected = selectedElements.has(element.id);
                      const isEdited = editedTexts[element.id] !== undefined;

                      return (
                        <div
                          key={element.id}
                          className={`p-2 rounded-lg text-sm flex items-center justify-between cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-red-50 border border-red-200'
                              : isEdited
                              ? 'bg-orange-50 border border-orange-200'
                              : 'bg-gray-50 border border-gray-200 hover:bg-gray-100'
                          }`}
                          onClick={() => toggleElementSelection(element.id)}
                          onDoubleClick={() => setEditingElement(element)}
                        >
                          <span className={`truncate flex-1 ${isSelected ? 'line-through text-red-600' : ''}`}>
                            {isEdited ? (
                              <>
                                <span className="line-through text-gray-400">{element.text}</span>
                                <span className="ml-2 text-orange-600">→ {editedTexts[element.id]}</span>
                              </>
                            ) : (
                              element.text
                            )}
                          </span>
                          <div className="flex items-center space-x-2 ml-2">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingElement(element);
                              }}
                              className="p-1 text-blue-600 hover:bg-blue-100 rounded"
                              title="Modifier"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleElementSelection(element.id);
                              }}
                              className={`p-1 rounded ${
                                isSelected
                                  ? 'text-green-600 hover:bg-green-100'
                                  : 'text-red-600 hover:bg-red-100'
                              }`}
                              title={isSelected ? 'Annuler suppression' : 'Supprimer'}
                            >
                              {isSelected ? <Check className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Boutons d'action */}
            <div className="flex flex-wrap justify-center gap-4">
              <button
                onClick={applyManualChanges}
                disabled={selectedElements.size === 0 && Object.keys(editedTexts).length === 0}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center space-x-2"
              >
                <Check className="h-5 w-5" />
                <span>Appliquer les modifications ({selectedElements.size + Object.keys(editedTexts).length})</span>
              </button>
              {processedPdfBlob && (
                <>
                  <button
                    onClick={handleSave}
                    className="px-6 py-3 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition-colors flex items-center space-x-2"
                  >
                    <Save className="h-5 w-5" />
                    <span>Enregistrer</span>
                  </button>
                  <button
                    onClick={handleDownloadCopy}
                    className="px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-lg transition-colors flex items-center space-x-2"
                  >
                    <Download className="h-5 w-5" />
                    <span>Télécharger une copie</span>
                  </button>
                </>
              )}
              <button
                onClick={handleReset}
                className="px-6 py-3 bg-gray-500 hover:bg-gray-600 text-white font-medium rounded-lg transition-colors flex items-center space-x-2"
              >
                <X className="h-5 w-5" />
                <span>Nouveau fichier</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  // Module Tickets Ouverts - Visible par tous
  const OpenTicketsModule = () => {
    const [availableTickets, setAvailableTickets] = useState([]);
    const [takenTickets, setTakenTickets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('available'); // 'available' ou 'taken'

    useEffect(() => {
      // Charger les tickets (uniquement type Ticket, pas les BI)
      loadData('bis', (bisData) => {
        loadData('tasks', (tasksData) => {
          loadData('employees', (employeesData) => {
            const allBis = bisData ? (Array.isArray(bisData) ? bisData : Object.values(bisData)) : [];
            const allTasks = tasksData ? (Array.isArray(tasksData) ? tasksData : Object.values(tasksData)) : [];
            const allEmployees = employeesData ? (Array.isArray(employeesData) ? employeesData : Object.values(employeesData)) : [];

            // Filtrer uniquement les tickets (type === 'Ticket')
            const ticketsOnly = allBis.filter(bi => bi.type === 'Ticket');

            const available = [];
            const taken = [];

            ticketsOnly.forEach(ticket => {
              // Vérifier que le ticket n'est pas clôturé
              const isTicketClosed = ticket.statut === 'termine' || ticket.statut === 'cloture' ||
                                    ticket.statut === 'TERMINÉ' || ticket.statut === 'terminé' ||
                                    ticket.statut === 'CLOTURE' || ticket.statut === 'clôturé';

              if (isTicketClosed) return;

              // Chercher les tâches associées à ce ticket
              const ticketTasks = allTasks.filter(t =>
                t.biId === ticket.id &&
                t.status !== 'termine' &&
                t.status !== 'cloture'
              );

              // Vérifier si le ticket est pris (a une tâche assignée)
              const assignedTask = ticketTasks.find(t => t.employeeId);

              if (assignedTask) {
                // Ticket pris - trouver l'employé
                const employee = allEmployees.find(e => e.id === assignedTask.employeeId);
                taken.push({
                  id: ticket.id,
                  reference: ticket.reference,
                  description: ticket.description,
                  clientNom: ticket.clientNom,
                  dateCreation: ticket.dateCreation,
                  priority: ticket.priority || 'normale',
                  assignedTo: employee ? `${employee.prenom} ${employee.nom}` : 'Employé inconnu',
                  assignedAt: assignedTask.assignedAt || assignedTask.createdAt,
                  taskId: assignedTask.id,
                  employeeId: assignedTask.employeeId
                });
              } else {
                // Ticket disponible
                available.push({
                  id: ticket.id,
                  reference: ticket.reference,
                  description: ticket.description,
                  clientNom: ticket.clientNom,
                  dateCreation: ticket.dateCreation,
                  priority: ticket.priority || 'normale'
                });
              }
            });

            // Trier par priorité
            const priorityOrder = { urgente: 0, haute: 1, normale: 2, basse: 3 };
            available.sort((a, b) => (priorityOrder[a.priority] || 2) - (priorityOrder[b.priority] || 2));
            taken.sort((a, b) => (priorityOrder[a.priority] || 2) - (priorityOrder[b.priority] || 2));

            setAvailableTickets(available);
            setTakenTickets(taken);
            setLoading(false);
          });
        });
      });
    }, []);

    const handleTakeTicket = (ticket) => {
      if (!currentUser) {
        alert('Vous devez être connecté pour prendre un ticket');
        return;
      }

      const employeeId = currentUser.employeeId || currentUser.id;
      const today = new Date().toISOString().split('T')[0];

      // Créer une nouvelle tâche pour ce ticket
      const allTasks = JSON.parse(localStorage.getItem('seram_tasks') || '[]');
      const newTask = {
        id: Date.now().toString(),
        biId: ticket.id,
        biReference: ticket.reference,
        client: ticket.clientNom,
        employeeId,
        description: ticket.description || `Intervention ${ticket.reference}`,
        date: today,
        startTime: '08:00',
        endTime: '17:00',
        breakTime: 60,
        priority: ticket.priority || 'normale',
        status: 'en_cours',
        assignedAt: new Date().toISOString(),
        createdAt: new Date().toISOString()
      };
      const updatedTasks = [...allTasks, newTask];
      localStorage.setItem('seram_tasks', JSON.stringify(updatedTasks));
      saveData('tasks', updatedTasks);

      // Mettre à jour les listes locales
      const employeeName = currentUser.prenom ? `${currentUser.prenom} ${currentUser.nom}` : currentUser.name || 'Moi';
      setAvailableTickets(prev => prev.filter(t => t.id !== ticket.id));
      setTakenTickets(prev => [...prev, {
        ...ticket,
        assignedTo: employeeName,
        assignedAt: new Date().toISOString(),
        taskId: newTask.id,
        employeeId
      }]);

      alert(`Vous avez pris le ticket ${ticket.reference} !`);
    };

    const handleReleaseTicket = (ticket) => {
      if (!currentUser) {
        alert('Vous devez être connecté');
        return;
      }

      const currentEmployeeId = currentUser.employeeId || currentUser.id;

      // Vérifier que c'est bien la personne qui a pris le ticket
      if (ticket.employeeId !== currentEmployeeId) {
        alert('Seule la personne qui a pris ce ticket peut le reposer');
        return;
      }

      // Supprimer la tâche associée
      const allTasks = JSON.parse(localStorage.getItem('seram_tasks') || '[]');
      const updatedTasks = allTasks.filter(t => t.id !== ticket.taskId);
      localStorage.setItem('seram_tasks', JSON.stringify(updatedTasks));
      saveData('tasks', updatedTasks);

      // Mettre à jour les listes locales
      setTakenTickets(prev => prev.filter(t => t.id !== ticket.id));
      setAvailableTickets(prev => [...prev, {
        id: ticket.id,
        reference: ticket.reference,
        description: ticket.description,
        clientNom: ticket.clientNom,
        dateCreation: ticket.dateCreation,
        priority: ticket.priority
      }].sort((a, b) => {
        const priorityOrder = { urgente: 0, haute: 1, normale: 2, basse: 3 };
        return (priorityOrder[a.priority] || 2) - (priorityOrder[b.priority] || 2);
      }));

      alert(`Le ticket ${ticket.reference} a été reposé`);
    };

    const getPriorityBadge = (priority) => {
      switch (priority) {
        case 'urgente': return 'bg-red-100 text-red-800 border-red-300';
        case 'haute': return 'bg-orange-100 text-orange-800 border-orange-300';
        case 'normale': return 'bg-blue-100 text-blue-800 border-blue-300';
        case 'basse': return 'bg-gray-100 text-gray-800 border-gray-300';
        default: return 'bg-blue-100 text-blue-800 border-blue-300';
      }
    };

    return (
      <div className="space-y-6">
        {/* En-tête */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <AlertCircle className="h-8 w-8 text-orange-600" />
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Gestion des Tickets</h1>
              <p className="text-gray-600">Tickets disponibles et en cours de traitement</p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <div className="bg-green-100 px-4 py-2 rounded-lg">
              <span className="text-green-800 font-semibold">{availableTickets.length} Disponible(s)</span>
            </div>
            <div className="bg-blue-100 px-4 py-2 rounded-lg">
              <span className="text-blue-800 font-semibold">{takenTickets.length} En cours</span>
            </div>
          </div>
        </div>

        {/* Onglets */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="border-b border-gray-200">
            <div className="flex">
              <button
                onClick={() => setActiveTab('available')}
                className={`flex-1 py-4 px-6 text-center font-medium transition-colors ${
                  activeTab === 'available'
                    ? 'bg-green-50 text-green-700 border-b-2 border-green-500'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-center space-x-2">
                  <AlertCircle className="h-5 w-5" />
                  <span>Tickets à prendre</span>
                  <span className={`ml-2 px-2 py-0.5 rounded-full text-xs ${
                    activeTab === 'available' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                  }`}>
                    {availableTickets.length}
                  </span>
                </div>
              </button>
              <button
                onClick={() => setActiveTab('taken')}
                className={`flex-1 py-4 px-6 text-center font-medium transition-colors ${
                  activeTab === 'taken'
                    ? 'bg-blue-50 text-blue-700 border-b-2 border-blue-500'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-center space-x-2">
                  <User className="h-5 w-5" />
                  <span>Tickets pris</span>
                  <span className={`ml-2 px-2 py-0.5 rounded-full text-xs ${
                    activeTab === 'taken' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
                  }`}>
                    {takenTickets.length}
                  </span>
                </div>
              </button>
            </div>
          </div>

          <div className="p-6">
            {loading ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mx-auto"></div>
                <p className="text-gray-500 mt-4">Chargement des tickets...</p>
              </div>
            ) : activeTab === 'available' ? (
              // Tickets disponibles
              availableTickets.length === 0 ? (
                <div className="text-center py-12">
                  <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">Aucun ticket disponible</h3>
                  <p className="text-gray-500">Tous les tickets sont actuellement pris en charge</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {availableTickets.map((ticket) => (
                    <div
                      key={ticket.id}
                      className="bg-white rounded-xl shadow-sm border-l-4 border-l-green-500 border border-gray-200 p-6 hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-3 mb-2">
                            <h3 className="text-lg font-semibold text-gray-900">{ticket.reference}</h3>
                            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-700">
                              Ticket
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${getPriorityBadge(ticket.priority)}`}>
                              {ticket.priority || 'normale'}
                            </span>
                          </div>

                          <p className="text-gray-600 mb-3">{ticket.description || 'Aucune description'}</p>

                          <div className="flex items-center space-x-4 text-sm text-gray-500">
                            <span className="flex items-center">
                              <Building className="h-4 w-4 mr-1" />
                              {ticket.clientNom || 'Client non défini'}
                            </span>
                            {ticket.dateCreation && (
                              <span className="flex items-center">
                                <Clock className="h-4 w-4 mr-1" />
                                Créé le {new Date(ticket.dateCreation).toLocaleDateString('fr-FR')}
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          onClick={() => handleTakeTicket(ticket)}
                          className="ml-4 px-6 py-3 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition-colors flex items-center space-x-2"
                        >
                          <Plus className="h-5 w-5" />
                          <span>Prendre</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : (
              // Tickets pris
              takenTickets.length === 0 ? (
                <div className="text-center py-12">
                  <AlertCircle className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">Aucun ticket en cours</h3>
                  <p className="text-gray-500">Les tickets pris apparaîtront ici</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {takenTickets.map((ticket) => (
                    <div
                      key={ticket.id}
                      className="bg-white rounded-xl shadow-sm border-l-4 border-l-blue-500 border border-gray-200 p-6"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-3 mb-2">
                            <h3 className="text-lg font-semibold text-gray-900">{ticket.reference}</h3>
                            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-700">
                              Ticket
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${getPriorityBadge(ticket.priority)}`}>
                              {ticket.priority || 'normale'}
                            </span>
                          </div>

                          <p className="text-gray-600 mb-3">{ticket.description || 'Aucune description'}</p>

                          <div className="flex items-center space-x-4 text-sm text-gray-500">
                            <span className="flex items-center">
                              <Building className="h-4 w-4 mr-1" />
                              {ticket.clientNom || 'Client non défini'}
                            </span>
                            {ticket.dateCreation && (
                              <span className="flex items-center">
                                <Clock className="h-4 w-4 mr-1" />
                                Créé le {new Date(ticket.dateCreation).toLocaleDateString('fr-FR')}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="ml-4 flex flex-col items-end space-y-2">
                          <div className="bg-blue-50 px-4 py-3 rounded-lg">
                            <p className="text-xs text-blue-600 mb-1">Pris par</p>
                            <p className="font-semibold text-blue-900">{ticket.assignedTo}</p>
                            {ticket.assignedAt && (
                              <p className="text-xs text-blue-600 mt-1">
                                {new Date(ticket.assignedAt).toLocaleDateString('fr-FR')}
                              </p>
                            )}
                          </div>
                          {/* Bouton Reposer - visible uniquement pour la personne qui a pris le ticket */}
                          {ticket.employeeId === (currentUser?.employeeId || currentUser?.id) && (
                            <button
                              onClick={() => handleReleaseTicket(ticket)}
                              className="px-4 py-2 bg-orange-100 hover:bg-orange-200 text-orange-700 font-medium rounded-lg transition-colors flex items-center space-x-2 text-sm"
                            >
                              <X className="h-4 w-4" />
                              <span>Reposer</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        </div>
      </div>
    );
  };


const HomePage = () => {
  // Vérifier le rôle de l'utilisateur
  if (currentUser?.role === 'employee') {
    // Vue simplifiée pour les employés
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-blue-600 to-blue-800 rounded-xl p-6 text-white">
          <h1 className="text-3xl font-bold mb-2">SERAM Industrie</h1>
          <p className="text-blue-100">Mon espace de travail</p>
          <div className="mt-4 text-sm text-blue-100">
            {new Date().toLocaleDateString('fr-FR', { 
              weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' 
            })}
          </div>
        </div>

        {/* Seulement les modules autorisés pour les employés */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {getAvailableModules().map((module) => (
            <ModuleCard
              key={module.id}
              title={module.title}
              description={
                module.id === 'planning' ? 'Consulter mon planning et mes tâches assignées' :
                module.id === 'open-tickets' ? 'Voir et prendre en charge les tickets disponibles' :
                module.id === 'pointage' ? 'Pointer mes heures travaillées du jour' :
                module.id === 'electrical-analyzer' ? 'Analyser la qualité d\'énergie et les harmoniques' :
                'Module disponible'
              }
              icon={<module.icon className="h-8 w-8" />}
              color={module.color}
              onClick={() => setCurrentPage(module.id)}
              stats={
                module.id === 'planning' ? 'Mon planning' :
                module.id === 'open-tickets' ? 'Tickets disponibles' :
                module.id === 'pointage' ? 'Mes heures' :
                module.id === 'electrical-analyzer' ? 'Rapports électrique' :
                ''
              }
            />
          ))}
        </div>
      </div>
    );
  }

  // Vue complète pour admin et manager
  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-blue-600 to-blue-800 rounded-xl p-6 text-white">
        <h1 className="text-3xl font-bold mb-2">SERAM Industrie</h1>
        <p className="text-blue-100">Gestion d'équipe et planification</p>
        <div className="mt-4 text-sm text-blue-100">
          Semaine {new Date().toLocaleDateString('fr-FR', { 
            day: '2-digit', month: 'long', year: 'numeric' 
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg p-4 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Employés</p>
              <p className="text-2xl font-semibold text-gray-900">{stats.totalEmployees}</p>
            </div>
            <Users className="h-8 w-8 text-blue-600" />
          </div>
        </div>

        <div className="bg-white rounded-lg p-4 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">BI/Tickets</p>
              <p className="text-2xl font-semibold text-gray-900">{stats.totalBis}</p>
            </div>
            <FileText className="h-8 w-8 text-green-600" />
          </div>
        </div>

        <div className="bg-white rounded-lg p-4 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Heures semaine</p>
              <p className="text-2xl font-semibold text-gray-900">{stats.hoursThisWeek}h</p>
            </div>
            <Clock className="h-8 w-8 text-orange-600" />
          </div>
        </div>

        <div className="bg-white rounded-lg p-4 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">À valider</p>
              <p className="text-2xl font-semibold text-gray-900">{stats.pendingValidations}</p>
            </div>
            <AlertCircle className="h-8 w-8 text-red-600" />
          </div>
        </div>
      </div>

      {/* Modules filtrés selon les permissions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
  {getAvailableModules().map((module) => (
    <ModuleCard
  key={module.id}
  title={module.title}
  description={
    module.id === 'employees' ? 'Gérer les profils, statuts et informations de votre équipe' :
    module.id === 'bi-management' ? 'Créer et gérer vos bons d\'intervention et tickets' :
    module.id === 'planning' ? 'Attribuer des BI et tickets, organiser les horaires' :
    module.id === 'pointage' ? 'Pointer mes heures travaillées du jour' :
    module.id === 'open-tickets' ? 'Voir et prendre en charge les tickets non assignés' :
    module.id === 'projects' ? 'Superviser l\'avancement des BI et tickets' :
    module.id === 'validation' ? 'Valider et ajuster les heures déclarées' :
    module.id === 'electrical-analyzer' ? 'Analyser la qualité d\'énergie et les harmoniques' :

    'Analyser les performances et statistiques'
  }
  icon={<module.icon className="h-8 w-8" />}
  color={module.color}
  onClick={() => setCurrentPage(module.id)}
  stats={
    module.id === 'employees' ? `` :
    module.id === 'bi-management' ? `` :
    module.id === 'planning' ? '' :
    module.id === 'pointage' ? '' :
    module.id === 'open-tickets' ? 'Tickets ouverts' :
    module.id === 'projects' ? `${stats.activeProjects} actifs` :
    module.id === 'validation' ? `` :
    module.id === 'electrical-analyzer' ? 'Rapports électrique' :
    'Analytics'
  }
/>
  ))}
</div>

      
    </div>
  );
  };

  const ModuleCard = ({ title, description, icon, color, onClick, stats }) => {
    const colorClasses = {
      blue: 'border-blue-200 hover:border-blue-300 hover:bg-blue-50',
      green: 'border-green-200 hover:border-green-300 hover:bg-green-50',
      purple: 'border-purple-200 hover:border-purple-300 hover:bg-purple-50',
      orange: 'border-orange-200 hover:border-orange-300 hover:bg-orange-50',
      indigo: 'border-indigo-200 hover:border-indigo-300 hover:bg-indigo-50',
      gray: 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
    };

    const iconColorClasses = {
      blue: 'text-blue-600',
      green: 'text-green-600',
      purple: 'text-purple-600',
      orange: 'text-orange-600',
      indigo: 'text-indigo-600',
      gray: 'text-gray-600'
    };

    return (
      <div 
        onClick={onClick}
        className={`bg-white rounded-lg p-6 shadow-sm border-2 cursor-pointer transition-all duration-200 ${colorClasses[color]}`}
      >
        <div className="flex items-start justify-between mb-4">
          <div className={iconColorClasses[color]}>{icon}</div>
          <ArrowRight className="h-5 w-5 text-gray-400" />
        </div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
        <p className="text-sm text-gray-600 mb-3">{description}</p>
        <div className="text-xs text-gray-500 font-medium">{stats}</div>
      </div>
    );
  };

  const ActivityItem = ({ type, title, time }) => {
    const typeStyles = {
      success: 'bg-green-100 text-green-800',
      warning: 'bg-orange-100 text-orange-800',
      info: 'bg-blue-100 text-blue-800',
      error: 'bg-red-100 text-red-800'
    };

    const icons = {
      success: <CheckCircle className="h-4 w-4" />,
      warning: <AlertCircle className="h-4 w-4" />,
      info: <TrendingUp className="h-4 w-4" />,
      error: <AlertCircle className="h-4 w-4" />
    };

    return (
      <div className="flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
        <div className={`p-2 rounded-full ${typeStyles[type]}`}>
          {icons[type]}
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-900">{title}</p>
          <p className="text-xs text-gray-500">{time}</p>
        </div>
      </div>
    );
  };

  // Page non implémentée
  const NotImplementedPage = ({ title }) => (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-200">
          <div className="mb-4">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto">
              <Settings className="h-8 w-8 text-gray-400" />
            </div>
          </div>
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">{title}</h2>
          <p className="text-gray-600 mb-4">Ce module sera développé prochainement</p>
          <button
            onClick={() => setCurrentPage('home')}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg transition-colors"
          >
            Retour à l'accueil
          </button>
        </div>
      </div>
    </div>
  );


const ValidationModule = () => {
  // Préserver la semaine sélectionnée via localStorage
  const [currentWeek, setCurrentWeek] = useState(() => {
    const saved = localStorage.getItem('seram_validationWeek');
    return saved ? new Date(saved) : new Date();
  });
  const [weekDays, setWeekDays] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [bis, setBis] = useState([]);
  const [editingTask, setEditingTask] = useState(null);
  const [validatedDays, setValidatedDays] = useState({});

  // Nouvel état pour afficher les détails de pointage
  const [showPointageDetails, setShowPointageDetails] = useState(null);

  // Sauvegarder la semaine quand elle change
  const handleWeekChange = (newWeek) => {
    setCurrentWeek(newWeek);
    localStorage.setItem('seram_validationWeek', newWeek.toISOString());
  };

  // Calculer les jours de la semaine
  useEffect(() => {
    const startOfWeek = new Date(currentWeek);
    const day = startOfWeek.getDay();
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
    startOfWeek.setDate(diff);
    
    const days = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(startOfWeek);
      date.setDate(startOfWeek.getDate() + i);
      days.push(date);
    }
    setWeekDays(days);
  }, [currentWeek]);

  // Charger les données depuis Firebase
  useEffect(() => {
    if (weekDays.length === 0) return;

    // Charger les employés
    loadData('employees', (data) => {
      if (data) {
        const employeesArray = Array.isArray(data) ? data : Object.values(data);
        setEmployees(employeesArray);
      }
    });

    // Charger les BIs
    loadData('bis', (data) => {
      if (data) {
        const bisArray = Array.isArray(data) ? data : Object.values(data);
        setBis(bisArray);
      }
    });

    // Charger les tâches
    loadData('tasks', (data) => {
      if (data) {
        const allTasks = Array.isArray(data) ? data : Object.values(data);
        
        // IMPORTANT: Synchroniser localStorage avec Firebase
        localStorage.setItem('seram_tasks', JSON.stringify(allTasks));
        
        console.log('Toutes les tâches:', allTasks);
        console.log('Dates de la semaine:', weekDays[0], 'au', weekDays[6]);
        
        const weekTasks = allTasks.filter(task => {
          if (!task.date) return false;
          
          const taskDate = new Date(task.date);
          const startWeek = new Date(weekDays[0]);
          startWeek.setHours(0, 0, 0, 0);
          
          const endWeek = new Date(weekDays[6]);
          endWeek.setHours(23, 59, 59, 999);
          
          const taskDateNormalized = new Date(task.date);
          taskDateNormalized.setHours(12, 0, 0, 0);
          
          const isInWeek = taskDateNormalized >= startWeek && taskDateNormalized <= endWeek;
          
          if (isInWeek) {
            console.log('Tâche incluse dans la semaine:', task);
          }
          
          return isInWeek;
        });
        
        console.log('Tâches filtrées pour la semaine:', weekTasks);
        setTasks(weekTasks);
      }
    });
  }, [weekDays]);

  const getTasksForDay = (employeeId, date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    
    console.log(`Recherche pour ${employeeId} le ${dateStr}`);
    
    const dayTasks = tasks.filter(t => {
      if (t.employeeId !== employeeId) return false;
      
      if (t.date === dateStr) {
        console.log('Tâche trouvée:', t);
        return true;
      }
      
      if (t.date && t.date.includes('T')) {
        const taskDateStr = t.date.split('T')[0];
        return taskDateStr === dateStr;
      }
      
      return false;
    });
    
    return dayTasks;
  };

  // Fonction modifiée pour calculer les heures basée sur le pointage réel
  const calculateHours = (task) => {
    // Si on a des données de pointage réel, les utiliser
    if (task.pointageDebut && task.pointageFin) {
      const start = new Date(`2000-01-01T${task.pointageDebut}:00`);
      const end = new Date(`2000-01-01T${task.pointageFin}:00`);
      const hours = (end - start) / (1000 * 60 * 60);
      const pauseHours = (task.pauseReelle || 0) / 60;
      return Math.max(0, hours - pauseHours);
    }
    
    // Sinon utiliser les heures planifiées
    if (!task.startTime || !task.endTime) return 0;
    const start = new Date(`2024-01-01 ${task.startTime}`);
    const end = new Date(`2024-01-01 ${task.endTime}`);
    const hours = (end - start) / (1000 * 60 * 60);
    return hours - (task.breakTime || 0) / 60;
  };

  // Nouvelle fonction pour formater les heures en format "Xh XXmin"
  const formatHours = (decimalHours) => {
    const hours = Math.floor(decimalHours);
    const minutes = Math.round((decimalHours - hours) * 60);
    
    if (hours === 0 && minutes === 0) return '0min';
    if (hours === 0) return `${minutes}min`;
    if (minutes === 0) return `${hours}h`;
    return `${hours}h ${minutes}min`;
  };

  // Fonction pour calculer la différence en minutes entre deux heures
  const calculateMinutesDifference = (startTime, endTime) => {
    if (!startTime || !endTime) return 0;
    const start = new Date(`2000-01-01T${startTime}:00`);
    const end = new Date(`2000-01-01T${endTime}:00`);
    return (end - start) / (1000 * 60);
  };

  // Fonction pour obtenir le statut de pointage d'une tâche
  const getPointageStatus = (task) => {
    if (task.pointageValide) {
      return {
        status: 'pointé',
        color: 'green',
        icon: '⏱️',
        tooltip: `Pointé: ${task.pointageDebut} - ${task.pointageFin}`
      };
    } else if (task.startTime && task.endTime) {
      return {
        status: 'planifié',
        color: 'blue',
        icon: '📅',
        tooltip: `Planifié: ${task.startTime} - ${task.endTime}`
      };
    }
    return {
      status: 'non défini',
      color: 'gray',
      icon: '❓',
      tooltip: 'Heures non définies'
    };
  };

  const validateDay = async (employeeId, date) => {
    const dateStr = date.toISOString().split('T')[0];
    
    const allTasksStored = JSON.parse(localStorage.getItem('seram_tasks') || '[]');
    
    const updatedAllTasks = allTasksStored.map(task => {
      if (task.employeeId === employeeId && task.date === dateStr) {
        return { ...task, validated: true, validatedAt: new Date().toISOString() };
      }
      return task;
    });
    
    localStorage.setItem('seram_tasks', JSON.stringify(updatedAllTasks));
    saveData('tasks', updatedAllTasks);
    
    setTasks(prevTasks => 
      prevTasks.map(task => {
        if (task.employeeId === employeeId && task.date === dateStr) {
          return { ...task, validated: true, validatedAt: new Date().toISOString() };
        }
        return task;
      })
    );
  };

  const unvalidateDay = async (employeeId, date) => {
    const dateStr = date.toISOString().split('T')[0];
    
    const allTasksStored = JSON.parse(localStorage.getItem('seram_tasks') || '[]');
    
    const updatedAllTasks = allTasksStored.map(task => {
      if (task.employeeId === employeeId && task.date === dateStr) {
        const { validated, validatedAt, ...taskWithoutValidation } = task;
        return taskWithoutValidation;
      }
      return task;
    });
    
    localStorage.setItem('seram_tasks', JSON.stringify(updatedAllTasks));
    saveData('tasks', updatedAllTasks);
    
    setTasks(prevTasks => 
      prevTasks.map(task => {
        if (task.employeeId === employeeId && task.date === dateStr) {
          const { validated, validatedAt, ...taskWithoutValidation } = task;
          return taskWithoutValidation;
        }
        return task;
      })
    );
  };

  const isDayValidated = (employeeId, date) => {
    const dayTasks = getTasksForDay(employeeId, date);
    return dayTasks.length > 0 && dayTasks.every(task => task.validated);
  };

  const createNewTask = (employeeId, date) => {
    setEditingTask({
      id: `new-${Date.now()}`,
      employeeId: employeeId,
      date: date.toISOString().split('T')[0],
      startTime: '08:00',
      endTime: '17:00',
      breakTime: 120,
      biId: '',
      biReference: '',
      client: '',
      
      pointageDebut: null,
      pointageFin: null,
      pauseReelle: null,
      pointageValide: false,
      
      validated: false,
      validatedAt: null,
      validatedBy: null,
      
      isNew: true
    });
  };

  const saveTaskUpdate = (updatedTask) => {
    const allTasks = JSON.parse(localStorage.getItem('seram_tasks') || '[]');
    
    if (updatedTask.isNew) {
      delete updatedTask.isNew;
      updatedTask.createdAt = new Date().toISOString();
      allTasks.push(updatedTask);
    } else {
      const index = allTasks.findIndex(t => t.id === updatedTask.id);
      if (index !== -1) {
        allTasks[index] = {...updatedTask, updatedAt: new Date().toISOString()};
      }
    }
    
    localStorage.setItem('seram_tasks', JSON.stringify(allTasks));
    saveData('tasks', allTasks);
    
    setTasks(prev => {
      if (updatedTask.isNew) {
        return [...prev, updatedTask];
      }
      return prev.map(t => t.id === updatedTask.id ? updatedTask : t);
    });
    
    setEditingTask(null);
  };

  const deleteTask = async (taskId) => {
    if (window.confirm('Supprimer cette tâche ?')) {
      // Utiliser loadDataOnce pour éviter boucle infinie
      const data = await loadDataOnce('tasks');
      const allTasks = Array.isArray(data) ? data : Object.values(data);
      const filtered = allTasks.filter(t => t.id !== taskId);
      saveData('tasks', filtered);
      setTasks(prev => prev.filter(t => t.id !== taskId));
      setEditingTask(null);
    }
  };

  const navigateWeek = (direction) => {
    const newWeek = new Date(currentWeek);
    newWeek.setDate(newWeek.getDate() + (direction * 7));
    handleWeekChange(newWeek);
  };

  // Composant Modal pour les détails de pointage
  const PointageDetailsModal = ({ task, onClose }) => {
    if (!task) return null;
    
    const pointageStatus = getPointageStatus(task);
    const heuresCalculees = calculateHours(task);
    
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-6 w-full max-w-lg">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <span>{pointageStatus.icon}</span>
            Détails du pointage
          </h3>
          
          <div className="space-y-3">
            {/* Informations de la tâche */}
            <div className="bg-gray-50 p-3 rounded-lg">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-gray-600">BI/Référence:</span>
                  <p className="font-medium">{task.biReference || 'Non défini'}</p>
                </div>
                <div>
                  <span className="text-gray-600">Client:</span>
                  <p className="font-medium">{task.client || 'Non défini'}</p>
                </div>
              </div>
            </div>
            
            {/* Horaires planifiés */}
            <div className="border-l-4 border-blue-400 pl-3">
              <h4 className="font-medium text-blue-900 mb-2">📅 Horaires planifiés</h4>
              <div className="grid grid-cols-3 gap-2 text-sm">
                <div>
                  <span className="text-gray-600">Début:</span>
                  <p className="font-medium">{task.startTime || '-'}</p>
                </div>
                <div>
                  <span className="text-gray-600">Fin:</span>
                  <p className="font-medium">{task.endTime || '-'}</p>
                </div>
                <div>
                  <span className="text-gray-600">Pause:</span>
                  <p className="font-medium">{task.breakTime || 0} min</p>
                </div>
              </div>
            </div>
            
            {/* Pointage réel si disponible */}
            {task.pointageValide && (
              <div className="border-l-4 border-green-400 pl-3">
                <h4 className="font-medium text-green-900 mb-2">⏱️ Pointage réel</h4>
                <div className="grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <span className="text-gray-600">Début:</span>
                    <p className="font-medium text-green-700">{task.pointageDebut || '-'}</p>
                  </div>
                  <div>
                    <span className="text-gray-600">Fin:</span>
                    <p className="font-medium text-green-700">{task.pointageFin || '-'}</p>
                  </div>
                  <div>
                    <span className="text-gray-600">Pause:</span>
                    <p className="font-medium text-green-700">{task.pauseReelle || 0} min</p>
                  </div>
                </div>
                
                {task.pointageAt && (
                  <div className="mt-2 text-xs text-gray-500">
                    Pointé le {new Date(task.pointageAt).toLocaleString('fr-FR')}
                    {task.pointageBy && ` par ${task.pointageBy}`}
                  </div>
                )}
                
                {/* Détails supplémentaires si disponibles */}
                {task.pointageDetails && (
                  <div className="mt-2 p-2 bg-green-50 rounded text-xs">
                    <p className="text-green-800">
                      Temps travaillé: {formatHours((task.pointageDetails.totalWorkTime || heuresCalculees * 60) / 60)}
                    </p>
                    {task.pointageDetails.pauses && task.pointageDetails.pauses.length > 0 && (
                      <p className="text-green-700 mt-1">
                        Nombre de pauses: {task.pointageDetails.pauses.length}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
            
            {/* Comparaison si pointage effectué */}
            {task.pointageValide && task.startTime && (
              <div className="bg-yellow-50 p-3 rounded-lg">
                <h4 className="font-medium text-yellow-900 mb-2">📊 Comparaison</h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">Heures planifiées:</span>
                    <p className="font-medium">
                      {formatHours((new Date(`2000-01-01T${task.endTime}:00`) - 
                         new Date(`2000-01-01T${task.startTime}:00`)) / 3600000 - 
                         (task.breakTime || 0) / 60)}
                    </p>
                  </div>
                  <div>
                    <span className="text-gray-600">Heures pointées:</span>
                    <p className="font-medium text-green-700">
                      {formatHours(heuresCalculees)}
                    </p>
                  </div>
                </div>
                
                {/* Différence */}
                {(() => {
                  const planifiees = (new Date(`2000-01-01T${task.endTime}:00`) - 
                                     new Date(`2000-01-01T${task.startTime}:00`)) / 3600000 - 
                                     (task.breakTime || 0) / 60;
                  const diff = heuresCalculees - planifiees;
                  if (Math.abs(diff) > 0.1) {
                    return (
                      <div className={`mt-2 p-2 rounded ${diff > 0 ? 'bg-blue-100' : 'bg-orange-100'}`}>
                        <span className={`text-sm font-medium ${diff > 0 ? 'text-blue-700' : 'text-orange-700'}`}>
                          {diff > 0 ? '↑' : '↓'} Écart: {diff > 0 ? '+' : ''}{diff.toFixed(2)}h
                        </span>
                      </div>
                    );
                  }
                  return null;
                })()}
              </div>
            )}
            
            {/* Statut de validation */}
            <div className={`p-3 rounded-lg ${task.validated ? 'bg-green-50' : 'bg-gray-50'}`}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {task.validated ? '✅ Heures validées' : '⏳ En attente de validation'}
                </span>
                {task.validatedAt && (
                  <span className="text-xs text-gray-500">
                    {new Date(task.validatedAt).toLocaleString('fr-FR')}
                  </span>
                )}
              </div>
            </div>
          </div>
          
          <div className="flex gap-3 mt-6">
            <button
              onClick={() => {
                setShowPointageDetails(null);
                setEditingTask(task);
              }}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg"
            >
              Modifier
            </button>
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
            >
              Fermer
            </button>
          </div>
        </div>
      </div>
    );
  };

  const dayNames = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
        <div className="flex items-center justify-between">
          <button 
            onClick={() => navigateWeek(-1)} 
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          
          <h2 className="text-xl font-semibold">
            Semaine du {weekDays[0]?.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long' })}
            {' au '}{weekDays[6]?.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}
          </h2>
          
          <button 
            onClick={() => navigateWeek(1)} 
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="p-4 text-left">Employé</th>
                {dayNames.map((day, idx) => (
                  <th key={idx} className={`p-3 text-center ${idx >= 5 ? 'bg-gray-100' : ''}`}>
                    <div>{day}</div>
                    <div className="text-xs text-gray-500">
                      {weekDays[idx]?.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}
                    </div>
                  </th>
                ))}
                <th className="p-3 text-center font-bold">Total</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((employee) => {
                let weekTotal = 0;
                
                return (
                  <tr key={employee.id} className="border-b hover:bg-gray-50">
                    <td className="p-4">
                      <div className="font-medium">{employee.prenom} {employee.nom}</div>
                      <div className="text-sm text-gray-500">{employee.statut}</div>
                    </td>
                    
                    {weekDays.map((day, idx) => {
                      const dayTasks = getTasksForDay(employee.id, day);
                      const dayHours = dayTasks.reduce((sum, t) => sum + calculateHours(t), 0);
                      const isValidated = isDayValidated(employee.id, day);
                      const hasUnpointedTasks = dayTasks.some(t => !t.pointageValide);
                      weekTotal += dayHours;
                      
                      return (
                        <td key={idx} className={`p-3 text-center ${idx >= 5 ? 'bg-gray-50' : ''} ${isValidated ? 'bg-green-50' : ''}`}>
                          {dayTasks.length > 0 ? (
                            <div className="space-y-1">
                              <div className={`font-medium ${isValidated ? 'text-green-700' : ''}`}>
                                {formatHours(dayHours)}
                                {isValidated && (
                                  <span className="ml-1 text-green-600" title="Heures validées">✓</span>
                                )}
                              </div>
                              
                              {/* Afficher chaque tâche avec indicateur de pointage */}
                              {dayTasks.map(task => {
                                const pointageStatus = getPointageStatus(task);
                                return (
                                  <div 
                                    key={task.id} 
                                    className="text-xs text-gray-500 cursor-pointer hover:text-blue-600 flex items-center justify-center gap-1"
                                    onClick={() => setShowPointageDetails(task)}
                                    title={pointageStatus.tooltip}
                                  >
                                    <span className={`text-${pointageStatus.color}-600`}>
                                      {pointageStatus.icon}
                                    </span>
                                    <span>
                                      {task.biReference} ({formatHours(calculateHours(task))})
                                    </span>
                                  </div>
                                );
                              })}
                              
                              {/* Boutons d'action */}
                              <div className="flex justify-center gap-1 mt-1">
                                <button
                                  onClick={() => createNewTask(employee.id, day)}
                                  className="p-1 bg-blue-100 hover:bg-blue-200 rounded"
                                  title="Ajouter un autre BI"
                                >
                                  <Plus className="h-3 w-3 text-blue-600" />
                                </button>
                                
                                {isValidated ? (
                                  <button
                                    onClick={() => unvalidateDay(employee.id, day)}
                                    className="p-1 bg-orange-100 hover:bg-orange-200 rounded"
                                    title="Annuler la validation"
                                  >
                                    <X className="h-3 w-3 text-orange-600" />
                                  </button>
                                ) : hasUnpointedTasks ? (
                                  <button
                                    className="p-1 bg-yellow-100 cursor-not-allowed rounded"
                                    title="Certaines tâches ne sont pas pointées"
                                    disabled
                                  >
                                    <AlertCircle className="h-3 w-3 text-yellow-600" />
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => validateDay(employee.id, day)}
                                    className="p-1 bg-green-100 hover:bg-green-200 rounded"
                                    title="Valider cette journée"
                                  >
                                    <Check className="h-3 w-3 text-green-600" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="group">
                              <span className="text-gray-400">-</span>
                              <button
                                onClick={() => createNewTask(employee.id, day)}
                                className="ml-2 p-1 bg-green-100 hover:bg-green-200 rounded opacity-0 group-hover:opacity-100 transition"
                                title="Ajouter des heures"
                              >
                                <Plus className="h-3 w-3 text-green-600" />
                              </button>
                            </div>
                          )}
                        </td>
                      );
                    })}
                    
                    <td className="p-3 text-center">
                      <div className="font-bold text-lg">{formatHours(weekTotal)}</div>
                      <div className="text-xs text-gray-500">
                        / {employee.statut === 'CDI' ? '39h' : '35h'}
                      </div>
                      
                      {(() => {
                        const allDaysValidated = weekDays.every(day => {
                          const dayTasks = getTasksForDay(employee.id, day);
                          return dayTasks.length === 0 || dayTasks.every(t => t.validated);
                        });
                        
                        const hasAnyTasks = weekDays.some(day => 
                          getTasksForDay(employee.id, day).length > 0
                        );
                        
                        if (hasAnyTasks && allDaysValidated) {
                          return (
                            <div className="text-xs text-green-600 font-medium">
                              ✓ Semaine validée
                            </div>
                          );
                        } else if (weekTotal >= (employee.statut === 'CDI' ? 39 : 35)) {
                          return (
                            <div className="text-xs text-blue-600 font-medium">
                              Quota atteint
                            </div>
                          );
                        }
                        return null;
                      })()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Légende mise à jour */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
        <div className="flex items-center gap-6 text-sm flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-green-50 border border-green-200 rounded"></div>
            <span>Journée validée</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-green-600">⏱️</span>
            <span>Heures pointées</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-blue-600">📅</span>
            <span>Heures planifiées</span>
          </div>
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-yellow-600" />
            <span>Pointage manquant</span>
          </div>
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-blue-600" />
            <span>Ajouter un BI</span>
          </div>
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 text-green-600" />
            <span>Valider la journée</span>
          </div>
        </div>
      </div>

      {/* Modal d'édition existant - Modifié pour afficher les infos de pointage */}
      {editingTask && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-semibold mb-4">
              {editingTask.isNew ? 'Ajouter des heures' : 'Modifier la tâche'}
            </h3>
            
            <div className="space-y-4">
              {/* Section BI/Client */}
              <div className="border-b pb-4">
                <h4 className="font-medium text-sm text-gray-700 mb-2">Informations générales</h4>
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium mb-1">BI/Ticket</label>
                    <select
                      value={editingTask.biId || ''}
                      onChange={(e) => {
                        const selectedBi = bis.find(bi => bi.id === e.target.value);
                        setEditingTask({
                          ...editingTask,
                          biId: e.target.value,
                          biReference: selectedBi?.reference || '',
                          client: selectedBi?.clientNom || ''
                        });
                      }}
                      className="w-full px-3 py-2 border rounded-lg"
                    >
                      <option value="">Sélectionner un BI</option>
                      {bis.filter(b => b.statut !== 'cloture' && b.statut !== 'termine').map(bi => (
                        <option key={bi.id} value={bi.id}>
                          {bi.reference} - {bi.clientNom}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Client</label>
                    <input
                      type="text"
                      value={editingTask.client || ''}
                      className="w-full px-3 py-2 border rounded-lg bg-gray-100"
                      disabled
                    />
                  </div>
                </div>
              </div>
              
              {/* Section Heures Planifiées */}
              <div className="border-b pb-4">
                <h4 className="font-medium text-sm text-blue-700 mb-2">📅 Heures planifiées</h4>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Début</label>
                    <input
                      type="time"
                      value={editingTask.startTime || ''}
                      onChange={(e) => setEditingTask({...editingTask, startTime: e.target.value})}
                      className="w-full px-2 py-1.5 border rounded-lg text-sm"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-xs font-medium mb-1">Fin</label>
                    <input
                      type="time"
                      value={editingTask.endTime || ''}
                      onChange={(e) => setEditingTask({...editingTask, endTime: e.target.value})}
                      className="w-full px-2 py-1.5 border rounded-lg text-sm"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-xs font-medium mb-1">Pause (min)</label>
                    <input
                      type="number"
                      value={editingTask.breakTime || 0}
                      onChange={(e) => setEditingTask({...editingTask, breakTime: parseInt(e.target.value) || 0})}
                      className="w-full px-2 py-1.5 border rounded-lg text-sm"
                      min="0"
                    />
                  </div>
                </div>
                {editingTask.startTime && editingTask.endTime && (
                  <div className="mt-2 text-xs text-blue-600">
                    Durée planifiée: {formatHours((calculateMinutesDifference(editingTask.startTime, editingTask.endTime) - (editingTask.breakTime || 0)) / 60)}
                  </div>
                )}
              </div>
              
              {/* Section Heures Pointées */}
              <div className="pb-4">
                <h4 className="font-medium text-sm text-green-700 mb-2">⏱️ Heures pointées</h4>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Début réel</label>
                    <input
                      type="time"
                      value={editingTask.pointageDebut || ''}
                      onChange={(e) => setEditingTask({...editingTask, pointageDebut: e.target.value})}
                      className="w-full px-2 py-1.5 border rounded-lg text-sm"
                      placeholder="--:--"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-xs font-medium mb-1">Fin réelle</label>
                    <input
                      type="time"
                      value={editingTask.pointageFin || ''}
                      onChange={(e) => setEditingTask({...editingTask, pointageFin: e.target.value})}
                      className="w-full px-2 py-1.5 border rounded-lg text-sm"
                      placeholder="--:--"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-xs font-medium mb-1">Pause réelle (min)</label>
                    <input
                      type="number"
                      value={editingTask.pauseReelle || 0}
                      onChange={(e) => setEditingTask({...editingTask, pauseReelle: parseInt(e.target.value) || 0})}
                      className="w-full px-2 py-1.5 border rounded-lg text-sm"
                      min="0"
                    />
                  </div>
                </div>
                
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="pointageValide"
                    checked={editingTask.pointageValide || false}
                    onChange={(e) => setEditingTask({...editingTask, pointageValide: e.target.checked})}
                    className="rounded"
                  />
                  <label htmlFor="pointageValide" className="text-xs text-gray-700">
                    Marquer comme pointé
                  </label>
                </div>
                
                {editingTask.pointageDebut && editingTask.pointageFin && (
                  <div className="mt-2 text-xs text-green-600">
                    Durée pointée: {formatHours((calculateMinutesDifference(editingTask.pointageDebut, editingTask.pointageFin) - (editingTask.pauseReelle || 0)) / 60)}
                  </div>
                )}
              </div>
              
              {/* Comparaison si les deux sont remplis */}
              {editingTask.startTime && editingTask.endTime && editingTask.pointageDebut && editingTask.pointageFin && (
                <div className="bg-yellow-50 p-3 rounded-lg">
                  <h4 className="text-xs font-medium text-yellow-900 mb-2">📊 Comparaison</h4>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-gray-600">Planifié:</span>
                      <p className="font-medium">
                        {formatHours((calculateMinutesDifference(editingTask.startTime, editingTask.endTime) - (editingTask.breakTime || 0)) / 60)}
                      </p>
                    </div>
                    <div>
                      <span className="text-gray-600">Pointé:</span>
                      <p className="font-medium text-green-700">
                        {formatHours((calculateMinutesDifference(editingTask.pointageDebut, editingTask.pointageFin) - (editingTask.pauseReelle || 0)) / 60)}
                      </p>
                    </div>
                  </div>
                  {(() => {
                    const planifiees = (calculateMinutesDifference(editingTask.startTime, editingTask.endTime) - (editingTask.breakTime || 0)) / 60;
                    const pointees = (calculateMinutesDifference(editingTask.pointageDebut, editingTask.pointageFin) - (editingTask.pauseReelle || 0)) / 60;
                    const diff = pointees - planifiees;
                    if (Math.abs(diff) > 0.05) {
                      return (
                        <div className={`mt-2 p-1 rounded ${diff > 0 ? 'bg-blue-100' : 'bg-orange-100'}`}>
                          <span className={`text-xs font-medium ${diff > 0 ? 'text-blue-700' : 'text-orange-700'}`}>
                            {diff > 0 ? '↑' : '↓'} Écart: {diff > 0 ? '+' : ''}{formatHours(Math.abs(diff))}
                          </span>
                        </div>
                      );
                    }
                    return null;
                  })()}
                </div>
              )}
            </div>
            
            <div className="flex space-x-3 mt-6">
              <button
                onClick={() => saveTaskUpdate(editingTask)}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg"
              >
                Enregistrer
              </button>
              
              {!editingTask.isNew && (
                <button
                  onClick={() => deleteTask(editingTask.id)}
                  className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg"
                >
                  Supprimer
                </button>
              )}
              
              <button
                onClick={() => setEditingTask(null)}
                className="px-4 py-2 border rounded-lg hover:bg-gray-50"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de détails de pointage */}
      {showPointageDetails && (
        <PointageDetailsModal 
          task={showPointageDetails} 
          onClose={() => setShowPointageDetails(null)} 
        />
      )}
    </div>
  );
};

// N'oubliez pas d'importer ces icônes en haut de votre fichier
// import { ChevronLeft, ChevronRight, Plus, X, Check, CheckCircle, AlertCircle } from 'lucide-react';

const PointageModule = () => {
  const [currentUser, setCurrentUser] = useState(null);
  const [todayTasks, setTodayTasks] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [employees, setEmployees] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // États pour le pointage en temps réel
  const [activePointages, setActivePointages] = useState({});
  const [pausedTasks, setPausedTasks] = useState({});
  
  // Nouveaux états pour la création de pointage
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [availableBIs, setAvailableBIs] = useState([]);
  const [selectedBI, setSelectedBI] = useState(null);
  const [customTaskTime, setCustomTaskTime] = useState({ start: '', end: '', pause: 30 });

  // Variable pour vérifier si c'est aujourd'hui
  const today = new Date().toISOString().split('T')[0];
  const isSelectedDateToday = selectedDate === today;

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('seram_user') || '{}');
    setCurrentUser(user);
    
    loadData('employees', (data) => {
      if (data) {
        const employeesData = Array.isArray(data) ? data : Object.values(data);
        setEmployees(employeesData);
        
        const matchingEmployee = employeesData.find(emp => 
          emp.acces?.email === user.username || 
          emp.id === user.employeeId ||
          (emp.prenom === user.prenom && emp.nom === user.nom)
        );
        
        if (matchingEmployee) {
          setSelectedEmployee(matchingEmployee);
          loadTasksForDate(matchingEmployee.id, selectedDate);
        }
        setIsLoading(false);
      }
    });

    // Charger les pointages actifs en temps réel (SANS saveData dans callback)
    loadData('activePointages', (data) => {
      if (data) {
        setActivePointages(data);
        localStorage.setItem('seram_active_pointages', JSON.stringify(data));
      } else {
        const savedActivePointages = localStorage.getItem('seram_active_pointages');
        if (savedActivePointages) {
          setActivePointages(JSON.parse(savedActivePointages));
        }
      }
    });

    // Charger les BI disponibles
    loadAvailableBIs();
  }, []);

  useEffect(() => {
    if (selectedEmployee) {
      loadTasksForDate(selectedEmployee.id, selectedDate);
    }
  }, [selectedDate, selectedEmployee]);

  const loadTasksForDate = (employeeId, date) => {
    loadData('tasks', (data) => {
      if (data) {
        const allTasks = Array.isArray(data) ? data : Object.values(data);
        const userTasks = allTasks.filter(t => 
          t.employeeId === employeeId && 
          t.date === date
        );
        setTodayTasks(userTasks);
      }
    });
  };

const formatHoursToHHMM = (decimalHours) => {
  if (!decimalHours || decimalHours === 0) return "0h";
  
  const hours = Math.floor(decimalHours);
  const minutes = Math.round((decimalHours - hours) * 60);
  
  if (minutes === 0) return `${hours}h`;
  if (hours === 0) return `${minutes}min`;
  
  return `${hours}h${minutes < 10 ? '0' : ''}${minutes}`;
};

  // Fonction pour charger les BI disponibles (exclure les clôturés)
  const loadAvailableBIs = () => {
    loadData('bis', (data) => {
      if (data) {
        const bisData = Array.isArray(data) ? data : Object.values(data);
        // Filtrer les BI en cours (exclure clôturé et terminé)
        const activeBIs = bisData.filter(bi =>
          bi.statut !== 'cloture' &&
          bi.statut !== 'termine'
        );
        setAvailableBIs(activeBIs);
      }
    });
  };

  // Fonction pour mettre en pause tous les autres pointages
  const pauseAllOtherPointages = (exceptTaskId) => {
    const now = new Date();
    const updatedPointages = {};
    
    Object.entries(activePointages).forEach(([taskId, pointage]) => {
      if (taskId !== exceptTaskId && pointage.status === 'active') {
        updatedPointages[taskId] = {
          ...pointage,
          status: 'paused',
          currentPauseStart: now.getTime()
        };
      } else {
        updatedPointages[taskId] = pointage;
      }
    });
    
    return updatedPointages;
  };

  // Fonction pour démarrer le pointage (modifiée)
  const startPointage = (taskId) => {
    // Vérification si c'est aujourd'hui
    if (!isSelectedDateToday) {
      alert("Le pointage n'est possible que pour la journée en cours");
      return;
    }

    const now = new Date();
    const timeString = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    
    // Mettre en pause tous les autres pointages actifs
    let updatedActivePointages = pauseAllOtherPointages(taskId);
    
    const newActivePointage = {
      taskId,
      startTime: timeString,
      startTimestamp: now.getTime(),
      pauses: [],
      totalPauseTime: 0,
      status: 'active'
    };

    updatedActivePointages = {
      ...updatedActivePointages,
      [taskId]: newActivePointage
    };

    setActivePointages(updatedActivePointages);
    localStorage.setItem('seram_active_pointages', JSON.stringify(updatedActivePointages));
    saveData('activePointages', updatedActivePointages);
  };

  // Fonction pour prendre une pause
  const startPause = (taskId) => {
    const now = new Date();
    const pointage = activePointages[taskId];
    
    if (pointage && pointage.status === 'active') {
      const updatedPointage = {
        ...pointage,
        status: 'paused',
        currentPauseStart: now.getTime()
      };

      const updatedActivePointages = {
        ...activePointages,
        [taskId]: updatedPointage
      };

      setActivePointages(updatedActivePointages);
      localStorage.setItem('seram_active_pointages', JSON.stringify(updatedActivePointages));
      saveData('activePointages', updatedActivePointages);
    }
  };

  // Fonction pour reprendre après une pause (modifiée)
  const resumeFromPause = (taskId) => {
    const now = new Date();
    const pointage = activePointages[taskId];
    
    if (pointage && pointage.status === 'paused') {
      // Mettre en pause tous les autres pointages actifs
      let updatedActivePointages = pauseAllOtherPointages(taskId);
      
      const pauseDuration = now.getTime() - pointage.currentPauseStart;
      const pauseMinutes = Math.round(pauseDuration / 60000);
      
      const updatedPointage = {
        ...pointage,
        status: 'active',
        pauses: [...pointage.pauses, {
          start: pointage.currentPauseStart,
          end: now.getTime(),
          duration: pauseMinutes
        }],
        totalPauseTime: pointage.totalPauseTime + pauseMinutes,
        currentPauseStart: null
      };

      updatedActivePointages = {
        ...updatedActivePointages,
        [taskId]: updatedPointage
      };

      setActivePointages(updatedActivePointages);
      localStorage.setItem('seram_active_pointages', JSON.stringify(updatedActivePointages));
      saveData('activePointages', updatedActivePointages);
    }
  };

  // Fonction pour créer une nouvelle tâche
  // Fonction corrigée pour créer une nouvelle tâche
const createNewTask = () => {
  if (!selectedBI || !customTaskTime.start || !customTaskTime.end) {
    alert('Veuillez remplir tous les champs');
    return;
  }

  // Créer un ID unique avec timestamp et random pour éviter les doublons
  const uniqueId = `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  const newTask = {
    id: uniqueId,
    employeeId: selectedEmployee.id,
    date: today,
    biId: selectedBI.id,
    biReference: selectedBI.reference || selectedBI.id,
    // Utiliser le bon nom de champ pour le client selon votre structure
    client: selectedBI.clientNom || selectedBI.client || 'Client non défini',
    startTime: customTaskTime.start,
    endTime: customTaskTime.end,
    breakTime: customTaskTime.pause,
    createdAt: new Date().toISOString(),
    createdBy: currentUser.username || currentUser.email,
    isManuallyCreated: true,
    pointageValide: false,
    // Ajouter les champs de pointage vides
    pointageDebut: null,
    pointageFin: null,
    pauseReelle: null,
    validated: false
  };

  // Récupérer les tâches existantes depuis localStorage
  const existingTasks = JSON.parse(localStorage.getItem('seram_tasks') || '[]');
  
  // Vérifier qu'on n'ajoute pas une tâche en double (même BI, même jour, même employé)
  const isDuplicate = existingTasks.some(task => 
    task.biReference === newTask.biReference && 
    task.date === newTask.date && 
    task.employeeId === newTask.employeeId &&
    task.startTime === newTask.startTime &&
    task.endTime === newTask.endTime
  );
  
  if (isDuplicate) {
    alert('Une tâche similaire existe déjà pour cette journée');
    return;
  }
  
  // Ajouter la nouvelle tâche
  const updatedTasks = [...existingTasks, newTask];
  
  // Sauvegarder dans localStorage
  localStorage.setItem('seram_tasks', JSON.stringify(updatedTasks));
  
  // Sauvegarder dans Firebase une seule fois
  saveData('tasks', updatedTasks);
  
  // Mettre à jour l'état local - Vérifier qu'on ne l'ajoute pas deux fois
  setTodayTasks(prevTasks => {
    // Vérifier que la tâche n'est pas déjà dans la liste
    const taskExists = prevTasks.some(t => t.id === newTask.id);
    if (taskExists) {
      return prevTasks;
    }
    return [...prevTasks, newTask];
  });
  
  // Fermer le modal et réinitialiser
  setShowCreateModal(false);
  setSelectedBI(null);
  setCustomTaskTime({ start: '', end: '', pause: 30 });
  
  // Log pour debug
  console.log('Nouvelle tâche créée:', newTask);
};

  // Fonction pour terminer le pointage
  // Fonction corrigée pour terminer le pointage sans freeze
const endPointage = (taskId) => {
  const now = new Date();
  const timeString = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const pointage = activePointages[taskId];
  
  if (!pointage) return;

  // Si en pause, calculer le temps de pause final
  let finalPauseTime = pointage.totalPauseTime;
  if (pointage.status === 'paused') {
    const pauseDuration = now.getTime() - pointage.currentPauseStart;
    const pauseMinutes = Math.round(pauseDuration / 60000);
    finalPauseTime += pauseMinutes;
  }

  // Récupérer directement depuis localStorage pour éviter le callback
  const allTasks = JSON.parse(localStorage.getItem('seram_tasks') || '[]');
  
  // Mettre à jour la tâche avec les données de pointage
  const updatedTasks = allTasks.map(task => {
    if (task.id === taskId) {
      return {
        ...task,
        pointageDebut: pointage.startTime,
        pointageFin: timeString,
        pauseReelle: finalPauseTime,
        pointageValide: true,
        pointageAt: new Date().toISOString(),
        pointageBy: currentUser.username || currentUser.email,
        pointageDetails: {
          startTimestamp: pointage.startTimestamp,
          endTimestamp: now.getTime(),
          pauses: pointage.pauses,
          totalWorkTime: Math.round((now.getTime() - pointage.startTimestamp - (finalPauseTime * 60000)) / 60000)
        }
      };
    }
    return task;
  });
  
  // Sauvegarder dans localStorage
  localStorage.setItem('seram_tasks', JSON.stringify(updatedTasks));
  
  // Sauvegarder dans Firebase
  saveData('tasks', updatedTasks);
  
  // Supprimer le pointage actif
  const updatedActivePointages = { ...activePointages };
  delete updatedActivePointages[taskId];
  setActivePointages(updatedActivePointages);
  localStorage.setItem('seram_active_pointages', JSON.stringify(updatedActivePointages));
  saveData('activePointages', updatedActivePointages);

  // Mettre à jour l'affichage local directement
  const updatedTodayTasks = todayTasks.map(task => {
    if (task.id === taskId) {
      return updatedTasks.find(t => t.id === taskId);
    }
    return task;
  });
  setTodayTasks(updatedTodayTasks);
  
  // Log pour debug
  console.log('Pointage terminé pour la tâche:', taskId);
};

  // Fonction pour calculer le temps écoulé
  const getElapsedTime = (pointage) => {
    if (!pointage) return '00:00';
    
    const now = Date.now();
    let elapsedMs = now - pointage.startTimestamp;
    
    // Soustraire le temps de pause
    if (pointage.status === 'paused') {
      elapsedMs -= (now - pointage.currentPauseStart);
    }
    elapsedMs -= (pointage.totalPauseTime * 60000);
    
    const hours = Math.floor(elapsedMs / 3600000);
    const minutes = Math.floor((elapsedMs % 3600000) / 60000);
    
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  };

  // Fonction pour calculer les heures
  const calculateHours = (task) => {
    if (task.pointageDebut && task.pointageFin) {
      const start = task.pointageDebut;
      const end = task.pointageFin;
      const breakTime = task.pauseReelle || 0;
      
      const startDate = new Date(`2000-01-01T${start}:00`);
      const endDate = new Date(`2000-01-01T${end}:00`);
      const hours = (endDate - startDate) / (1000 * 60 * 60);
      return Math.max(0, hours - (breakTime / 60));
    }
    return 0;
  };

  const getTotalHours = () => {
    return todayTasks.reduce((sum, task) => sum + calculateHours(task), 0);
  };

  const getWeekDates = () => {
    const dates = [];
    const current = new Date(selectedDate);
    const day = current.getDay();
    const diff = current.getDate() - day + (day === 0 ? -6 : 1);
    
    for (let i = 0; i < 5; i++) {
      const date = new Date(current);
      date.setDate(diff + i);
      dates.push(date.toISOString().split('T')[0]);
    }
    return dates;
  };

  // Timer pour mettre à jour l'affichage
  useEffect(() => {
    const interval = setInterval(() => {
      // Force un re-render pour mettre à jour les temps affichés
      setActivePointages(prev => ({ ...prev }));
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!selectedEmployee) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <User className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">Aucun profil employé associé à votre compte</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-indigo-800 rounded-xl p-6 text-white">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold mb-2">Pointage des heures</h1>
            <p className="text-indigo-100">
              {selectedEmployee.prenom} {selectedEmployee.nom}
            </p>
            <p className="text-xs text-indigo-200 mt-1">
              ID: {selectedEmployee.id} | Statut: {selectedEmployee.statut}
            </p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold">{getTotalHours().toFixed(1)}h</p>
            <p className="text-sm text-indigo-100">Total du jour</p>
          </div>
        </div>
      </div>

      {/* Sélecteur de date */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex items-center gap-4">
          <Calendar className="h-5 w-5 text-gray-600" />
          <div className="flex gap-2">
            {getWeekDates().map(date => {
              const dateObj = new Date(date);
              const isSelected = date === selectedDate;
              const isToday = date === today;
              const dayName = dateObj.toLocaleDateString('fr-FR', { weekday: 'short' });
              const dayNum = dateObj.getDate();
              
              return (
                <button
                  key={date}
                  onClick={() => setSelectedDate(date)}
                  className={`px-4 py-2 rounded-lg transition relative ${
                    isSelected 
                      ? 'bg-indigo-600 text-white' 
                      : isToday
                      ? 'bg-indigo-100 text-indigo-700 font-bold'
                      : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                  }`}
                >
                  <div className="text-xs">{dayName}</div>
                  <div className="font-semibold">{dayNum}</div>
                  {isToday && (
                    <div className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                  )}
                </button>
              );
            })}
          </div>
          <div className="ml-auto">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-2 border rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* Information sur la date et bouton de création */}
      {!isSelectedDateToday ? (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <p className="text-sm text-amber-800 font-medium">
            ⚠️ Le pointage n'est disponible que pour la journée en cours
          </p>
          <p className="text-sm text-amber-700 mt-1">
            Vous consultez l'historique du {new Date(selectedDate).toLocaleDateString('fr-FR', { 
              weekday: 'long', 
              day: 'numeric', 
              month: 'long', 
              year: 'numeric' 
            })}
          </p>
        </div>
      ) : (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
          <div className="flex justify-between items-center">
            <p className="text-sm text-blue-800">
              📅 Date sélectionnée : {new Date(selectedDate).toLocaleDateString('fr-FR', { 
                weekday: 'long', 
                day: 'numeric', 
                month: 'long', 
                year: 'numeric' 
              })}
            </p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Créer un pointage
            </button>
          </div>
        </div>
      )}

      {/* Liste des tâches */}
      <div className="space-y-4">
        {todayTasks.length === 0 ? (
          <div className="bg-white rounded-lg shadow p-12 text-center">
            <Clock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 text-lg">Aucune tâche planifiée pour cette journée</p>
            <p className="text-gray-500 text-sm mt-2">
              Les tâches doivent être créées dans le module de planification
            </p>
            {isSelectedDateToday && (
              <button
                onClick={() => setShowCreateModal(true)}
                className="mt-4 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-lg"
              >
                Créer une tâche
              </button>
            )}
          </div>
        ) : (
          todayTasks.map(task => {
            const pointage = activePointages[task.id];
            const isActive = !!pointage;
            const isPaused = pointage?.status === 'paused';

            return (
              <div key={task.id} className="bg-white rounded-lg shadow p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-semibold text-lg">{task.biReference || 'Tâche sans BI'}</h3>
                    <p className="text-gray-600">{task.client || 'Client non défini'}</p>
                    <p className="text-sm text-gray-500 mt-1">
                      Planifié: {task.startTime} - {task.endTime} 
                      ({((new Date(`2000-01-01T${task.endTime}:00`) - new Date(`2000-01-01T${task.startTime}:00`)) / 3600000 - (task.breakTime || 0) / 60).toFixed(1)}h)
                    </p>
                    {task.isManuallyCreated && (
                      <span className="inline-block mt-1 px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded">
                        Créé manuellement
                      </span>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {task.pointageValide ? (
                      <>
                        <span className="px-3 py-1 bg-green-100 text-green-700 rounded-lg text-sm font-medium">
                          ✓ Pointé
                        </span>
                        {task.validated && (
                          <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-lg text-sm font-medium">
                            Validé
                          </span>
                        )}
                      </>
                    ) : isActive ? (
                      <span className={`px-3 py-1 rounded-lg text-sm font-medium animate-pulse ${
                        isPaused ? 'bg-yellow-100 text-yellow-700' : 'bg-orange-100 text-orange-700'
                      }`}>
                        {isPaused ? '⏸ En pause' : '● En cours'}
                      </span>
                    ) : (
                      <span className="px-3 py-1 bg-gray-100 text-gray-600 rounded-lg text-sm font-medium">
                        {isSelectedDateToday ? 'Non pointé' : 'Non effectué'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Section de pointage */}
                {task.pointageValide ? (
                  // Affichage du pointage terminé
                  <div className="border-t pt-4">
                    <div className="bg-green-50 rounded-lg p-4">
                      <h4 className="font-medium text-green-900 mb-2">Pointage terminé</h4>
                      <div className="grid grid-cols-3 gap-4 text-sm">
                        <div>
                          <p className="text-gray-600">Début</p>
                          <p className="font-semibold">{task.pointageDebut}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Fin</p>
                          <p className="font-semibold">{task.pointageFin}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Pause</p>
                          <p className="font-semibold">{task.pauseReelle} min</p>
                        </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-green-200">
                        <p className="text-gray-600">Temps total travaillé</p>
                        <p className="text-xl font-bold text-green-700">{formatHoursToHHMM(calculateHours(task))}</p>
                      </div>
                    </div>
                  </div>
                ) : isActive && isSelectedDateToday ? (
                  // Affichage du pointage en cours
                  <div className="border-t pt-4">
                    <div className="bg-indigo-50 rounded-lg p-4">
                      <div className="flex justify-between items-center mb-4">
                        <h4 className="font-medium text-indigo-900">Pointage en cours</h4>
                        <div className="text-2xl font-bold text-indigo-600 font-mono">
                          {getElapsedTime(pointage)}
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-3 gap-2 text-sm mb-4">
                        <div className="bg-white rounded p-2">
                          <p className="text-gray-600 text-xs">Début</p>
                          <p className="font-semibold">{pointage.startTime}</p>
                        </div>
                        <div className="bg-white rounded p-2">
                          <p className="text-gray-600 text-xs">Pauses</p>
                          <p className="font-semibold">{pointage.totalPauseTime} min</p>
                        </div>
                        <div className="bg-white rounded p-2">
                          <p className="text-gray-600 text-xs">État</p>
                          <p className="font-semibold">{isPaused ? 'En pause' : 'Actif'}</p>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        {isPaused ? (
                          <button
                            onClick={() => resumeFromPause(task.id)}
                            className="flex-1 bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors"
                          >
                            <Play className="h-4 w-4" />
                            Reprendre
                          </button>
                        ) : (
                          <button
                            onClick={() => startPause(task.id)}
                            className="flex-1 bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors"
                          >
                            <Pause className="h-4 w-4" />
                            Pause
                          </button>
                        )}
                        
                        <button
                          onClick={() => {
                            if (window.confirm('Êtes-vous sûr de vouloir terminer ce pointage ?')) {
                              endPointage(task.id);
                            }
                          }}
                          className="flex-1 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors"
                        >
                          <StopCircle className="h-4 w-4" />
                          Terminer
                        </button>
                      </div>
                    </div>
                  </div>
                ) : isSelectedDateToday && !task.pointageValide ? (
                  // Bouton pour démarrer le pointage
                  <div className="border-t pt-4">
                    <button
                      onClick={() => startPointage(task.id)}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-lg flex items-center justify-center gap-2 text-lg font-medium transition-colors"
                    >
                      <PlayCircle className="h-6 w-6" />
                      Démarrer le pointage
                    </button>
                  </div>
                ) : !isSelectedDateToday && !task.pointageValide ? (
                  // Message pour les jours passés/futurs
                  <div className="border-t pt-4">
                    <div className="bg-gray-50 rounded-lg p-4 text-center">
                      <p className="text-gray-500 text-sm">
                        {new Date(selectedDate) < new Date(today) 
                          ? "Cette tâche n'a pas été pointée" 
                          : "Le pointage sera disponible le jour même"}
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>

      {/* Modal de création de pointage */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full">
            <h3 className="text-xl font-bold mb-4">Créer un nouveau pointage</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Sélectionner un BI</label>
                <select
                  value={selectedBI?.id || ''}
                  onChange={(e) => {
                    const bi = availableBIs.find(b => b.id === e.target.value);
                    setSelectedBI(bi);
                  }}
                  className="w-full p-2 border rounded-lg"
                >
                  <option value="">-- Choisir un BI --</option>
                  {availableBIs.map(bi => (
                    <option key={bi.id} value={bi.id}>
                      {bi.reference || bi.id} - {bi.clientNom || bi.client || 'Sans client'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Heure début</label>
                  <input
                    type="time"
                    value={customTaskTime.start}
                    onChange={(e) => setCustomTaskTime({...customTaskTime, start: e.target.value})}
                    className="w-full p-2 border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Heure fin</label>
                  <input
                    type="time"
                    value={customTaskTime.end}
                    onChange={(e) => setCustomTaskTime({...customTaskTime, end: e.target.value})}
                    className="w-full p-2 border rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Pause (minutes)</label>
                <input
                  type="number"
                  value={customTaskTime.pause}
                  onChange={(e) => setCustomTaskTime({...customTaskTime, pause: parseInt(e.target.value) || 0})}
                  className="w-full p-2 border rounded-lg"
                  min="0"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  setSelectedBI(null);
                  setCustomTaskTime({ start: '', end: '', pause: 30 });
                }}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Annuler
              </button>
              <button
                onClick={createNewTask}
                className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
              >
                Créer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Résumé */}
      {todayTasks.length > 0 && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="font-semibold mb-4">Résumé de la journée</h3>
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <p className="text-2xl font-bold text-gray-900">{todayTasks.length}</p>
              <p className="text-sm text-gray-600">Tâches</p>
            </div>
            <div className="text-center p-3 bg-indigo-50 rounded-lg">
              <p className="text-2xl font-bold text-indigo-600">{formatHoursToHHMM(getTotalHours())}</p>
              <p className="text-sm text-gray-600">Total validé</p>
            </div>
            <div className="text-center p-3 bg-green-50 rounded-lg">
              <p className="text-2xl font-bold text-green-600">
                {todayTasks.filter(t => t.pointageValide).length}
              </p>
              <p className="text-sm text-gray-600">Terminés</p>
            </div>
          </div>
          
          
        </div>
      )}
    </div>
  );
};


const ReportsModule = () => {
  // Préserver les filtres via localStorage
  const [selectedPeriod, setSelectedPeriod] = useState(() => {
    return localStorage.getItem('seram_reportPeriod') || 'week';
  });
  const [selectedDate, setSelectedDate] = useState(() => {
    const saved = localStorage.getItem('seram_reportDate');
    return saved ? new Date(saved) : new Date();
  });
  const [selectedEmployee, setSelectedEmployee] = useState(() => {
    return localStorage.getItem('seram_reportEmployee') || 'all';
  });
  const [selectedBi, setSelectedBi] = useState(() => {
    return localStorage.getItem('seram_reportBi') || 'all';
  });
  const [reportData, setReportData] = useState({ byDay: {}, byEmployee: [] });
  const [employees, setEmployees] = useState([]);
  const [bis, setBis] = useState([]);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);

  // Fonctions pour sauvegarder les filtres
  const handlePeriodChange = (period) => {
    setSelectedPeriod(period);
    localStorage.setItem('seram_reportPeriod', period);
  };
  const handleDateChange = (date) => {
    setSelectedDate(date);
    localStorage.setItem('seram_reportDate', date.toISOString());
  };
  const handleEmployeeChange = (emp) => {
    setSelectedEmployee(emp);
    localStorage.setItem('seram_reportEmployee', emp);
  };
  const handleBiChange = (bi) => {
    setSelectedBi(bi);
    localStorage.setItem('seram_reportBi', bi);
  };

  const [emailData, setEmailData] = useState({
    to: '',
    subject: `Rapport SERAM - ${new Date().toLocaleDateString('fr-FR')}`,
    message: 'Veuillez trouver ci-joint le rapport des heures.'
  });
  const [sendingEmail, setSendingEmail] = useState(false);

  // Charger les données au montage et quand les filtres changent
  useEffect(() => {
    // Charger les employés
    loadData('employees', (data) => {
      if (data) {
        const employeesArray = Array.isArray(data) ? data : Object.values(data);
        setEmployees(employeesArray);
      }
    });

    // Charger les BIs
    loadData('bis', (data) => {
      if (data) {
        const bisArray = Array.isArray(data) ? data : Object.values(data);
        setBis(bisArray);
      }
    });

    try {
      if (window.emailjs) {
        window.emailjs.init("qjli1bqzPr--oapvs");
        console.log("✅ EmailJS initialisé avec succès");
      } else {
        console.error("❌ EmailJS non trouvé dans window");
      }
    } catch (error) {
      console.error("❌ Erreur lors de l'initialisation EmailJS:", error);
    }
    // Charger et traiter les données de rapport
    loadReportData();
  }, [selectedPeriod, selectedDate, selectedEmployee, selectedBi, employees]);

  const loadReportData = () => {
    loadData('tasks', (data) => {
      if (data) {
        const allTasks = Array.isArray(data) ? data : Object.values(data);
        
        // Filtrer selon la période sélectionnée
        const filteredTasks = filterTasksByPeriod(allTasks);
        
        // Appliquer les filtres employé et BI
        let finalTasks = filteredTasks;
        if (selectedEmployee !== 'all') {
          finalTasks = finalTasks.filter(t => t.employeeId === selectedEmployee);
        }
        if (selectedBi !== 'all') {
          finalTasks = finalTasks.filter(t => t.biId === selectedBi);
        }

        // Grouper et calculer les statistiques
        const processedData = processReportData(finalTasks);
        setReportData(processedData);
      }
    });
  };

  const filterTasksByPeriod = (tasks) => {
    const startDate = new Date(selectedDate);
    let endDate = new Date(selectedDate);
    
    switch (selectedPeriod) {
      case 'day':
        // Même jour
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(23, 59, 59, 999);
        break;
      case 'week':
        // Début de semaine (lundi)
        const day = startDate.getDay();
        const diff = startDate.getDate() - day + (day === 0 ? -6 : 1);
        startDate.setDate(diff);
        startDate.setHours(0, 0, 0, 0);
        endDate = new Date(startDate);
        endDate.setDate(startDate.getDate() + 6);
        endDate.setHours(23, 59, 59, 999);
        break;
      case 'month':
        startDate.setDate(1);
        startDate.setHours(0, 0, 0, 0);
        endDate = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0);
        endDate.setHours(23, 59, 59, 999);
        break;
      default:
        break;
    }

    return tasks.filter(task => {
      if (!task.date) return false;
      const taskDate = new Date(task.date);
      return taskDate >= startDate && taskDate <= endDate;
    });
  };

  const processReportData = (tasks) => {
  // NOUVEAU: Grouper d'abord par jour, puis par employé
  const dayBreakdown = {};
  const employeeTotals = {};

  tasks.forEach(task => {
    if (!task.employeeId || !task.date) return;

    const employee = employees.find(e => e.id === task.employeeId);
    const employeeName = employee ? `${employee.prenom} ${employee.nom}` : 'Inconnu';
    const hours = calculateTaskHours(task);
    const taskDate = task.date;

    // Initialiser le jour si nécessaire
    if (!dayBreakdown[taskDate]) {
      dayBreakdown[taskDate] = {
        date: taskDate,
        employees: {}
      };
    }

    // Initialiser l'employé pour ce jour si nécessaire
    if (!dayBreakdown[taskDate].employees[task.employeeId]) {
      dayBreakdown[taskDate].employees[task.employeeId] = {
        employeeId: task.employeeId,
        employeeName: employeeName,
        statut: employee?.statut || '',
        tasks: [],
        totalHours: 0,
        validatedHours: 0,
        pointedHours: 0
      };
    }

    // Ajouter la tâche au jour
    dayBreakdown[taskDate].employees[task.employeeId].tasks.push({
      biReference: task.biReference || 'Sans BI',
      client: task.client || '',
      description: task.description || '',
      startTime: task.pointageDebut || task.startTime || '',
      endTime: task.pointageFin || task.endTime || '',
      hours: hours,
      validated: task.validated || false,
      pointed: task.pointageValide || false
    });

    dayBreakdown[taskDate].employees[task.employeeId].totalHours += hours;

    if (task.validated || task.isValidated) {
      dayBreakdown[taskDate].employees[task.employeeId].validatedHours += hours;
    }

    if (task.pointageValide || task.pointed) {
      dayBreakdown[taskDate].employees[task.employeeId].pointedHours += hours;
    }

    // Calculer aussi les totaux par employé (pour le résumé)
    if (!employeeTotals[task.employeeId]) {
      employeeTotals[task.employeeId] = {
        employeeId: task.employeeId,
        employeeName: employeeName,
        statut: employee?.statut || '',
        totalHours: 0,
        validatedHours: 0,
        pointedHours: 0,
        biBreakdown: {},
        tasks: []
      };
    }

    employeeTotals[task.employeeId].totalHours += hours;

    if (task.validated || task.isValidated) {
      employeeTotals[task.employeeId].validatedHours += hours;
    }

    if (task.pointageValide || task.pointed) {
      employeeTotals[task.employeeId].pointedHours += hours;
    }

    const biRef = task.biReference || 'Sans BI';
    if (!employeeTotals[task.employeeId].biBreakdown[biRef]) {
      employeeTotals[task.employeeId].biBreakdown[biRef] = 0;
    }
    employeeTotals[task.employeeId].biBreakdown[biRef] += hours;

    // Ajouter la tâche à la liste des tâches de l'employé
    employeeTotals[task.employeeId].tasks.push(task);
  });

  return {
    byDay: dayBreakdown,
    byEmployee: Object.values(employeeTotals)
  };
};

  const calculateTaskHours = (task) => {
    // Utiliser les heures pointées si disponibles
    if (task.pointageDebut && task.pointageFin) {
      const start = new Date(`2000-01-01T${task.pointageDebut}:00`);
      const end = new Date(`2000-01-01T${task.pointageFin}:00`);
      const hours = (end - start) / (1000 * 60 * 60);
      const pauseHours = (task.pauseReelle || 0) / 60;
      return Math.max(0, hours - pauseHours);
    }
    
    // Sinon utiliser les heures planifiées
    if (!task.startTime || !task.endTime) return 0;
    const start = new Date(`2000-01-01T${task.startTime}:00`);
    const end = new Date(`2000-01-01T${task.endTime}:00`);
    return (end - start) / (1000 * 60 * 60) - (task.breakTime || 0) / 60;
  };

  const formatHours = (decimalHours) => {
    const hours = Math.floor(decimalHours);
    const minutes = Math.round((decimalHours - hours) * 60);
    if (hours === 0 && minutes === 0) return '0min';
    if (hours === 0) return `${minutes}min`;
    if (minutes === 0) return `${hours}h`;
    return `${hours}h ${minutes}min`;
  };

   const generatePDFBase64 = async () => {
    const htmlContent = generateReportHTML();
    
    // Créer un conteneur temporaire
    const container = document.createElement('div');
    container.innerHTML = htmlContent;
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    document.body.appendChild(container);
    
    try {
      // Options pour html2pdf
      const options = {
        margin: 10,
        filename: `rapport-${new Date().toISOString().split('T')[0]}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };
      
      // Générer le PDF en base64
      const pdf = await html2pdf().set(options).from(container).outputPdf('datauristring');
      
      // Nettoyer
      document.body.removeChild(container);
      
      // Retourner seulement la partie base64 (sans le préfixe data:application/pdf;base64,)
      return pdf.split(',')[1];
    } catch (error) {
      document.body.removeChild(container);
      throw error;
    }
  };

  // Fonction d'envoi d'email avec PDF joint
  const handleSendEmailWithPDF = async () => {
    if (!emailData.to || !emailData.to.includes('@')) {
      alert('Veuillez entrer une adresse email valide');
      return;
    }

    setExportLoading(true);

    try {
      // Générer le PDF en base64
      console.log('📄 Génération du PDF...');
      const pdfBase64 = await generatePDFBase64();
      console.log('✅ PDF généré, taille:', Math.round(pdfBase64.length / 1024), 'KB');

      // Préparer les paramètres pour EmailJS
      const pdfEmployeeData = reportData?.byEmployee || reportData || [];
      const templateParams = {
        to_email: emailData.to,
        from_name: currentUser?.name || currentUser?.prenom || 'SERAM Dashboard',
        subject: emailData.subject || `Rapport SERAM - ${getPeriodText()}`,
        message: emailData.message || 'Veuillez trouver ci-joint le rapport des heures.',

        // Pour le PDF joint - IMPORTANT: Vérifier que votre template EmailJS supporte les pièces jointes
        pdf_content: pdfBase64,
        pdf_filename: `rapport-seram-${new Date().toISOString().split('T')[0]}.pdf`,

        // Données du rapport pour le corps de l'email
        period: getPeriodText(),
        total_hours: formatHours(Array.isArray(pdfEmployeeData) ? pdfEmployeeData.reduce((sum, r) => sum + r.totalHours, 0) : 0),
        validated_hours: formatHours(Array.isArray(pdfEmployeeData) ? pdfEmployeeData.reduce((sum, r) => sum + r.validatedHours, 0) : 0),
        employee_count: pdfEmployeeData.length
      };

      console.log('📤 Envoi de l\'email avec PDF...');
      const response = await emailjs.send(
        'service_mw8onhs',
        'template_2l9t4sb', 
        templateParams,
        'qjIi1bqzPr--oapvs'
      );

      console.log('✅ Email envoyé avec succès:', response);
      alert('Email envoyé avec succès avec le rapport PDF en pièce jointe !');
      
      // Réinitialiser le formulaire
      setEmailData({
        to: '',
        subject: `Rapport SERAM - ${new Date().toLocaleDateString('fr-FR')}`,
        message: 'Veuillez trouver ci-joint le rapport des heures.'
      });
      
    } catch (error) {
      console.error('❌ Erreur:', error);
      alert('Erreur lors de l\'envoi. Vérifiez la console pour plus de détails.');
    } finally {
      setExportLoading(false);
    }
  };

  const generatePDF = async () => {
    setExportLoading(true);
    
    // Créer le contenu HTML pour l'export
    const htmlContent = generateReportHTML();
    
    // Créer un blob et télécharger
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    
    // Nom du fichier avec date et période
    const fileName = `rapport-heures-${selectedPeriod}-${new Date().toISOString().split('T')[0]}.html`;
    link.download = fileName;
    link.click();
    
    URL.revokeObjectURL(url);
    setExportLoading(false);
    
    alert('Rapport exporté avec succès !');
  };

  const generateReportHTML = () => {
    const periodText = getPeriodText();

    // Nouvelle structure de données
    const byEmployee = reportData?.byEmployee || reportData || [];
    const byDay = reportData?.byDay || {};

    const totalHours = Array.isArray(byEmployee) ? byEmployee.reduce((sum, r) => sum + r.totalHours, 0) : 0;
    const totalValidated = Array.isArray(byEmployee) ? byEmployee.reduce((sum, r) => sum + r.validatedHours, 0) : 0;
    const totalPointed = Array.isArray(byEmployee) ? byEmployee.reduce((sum, r) => sum + r.pointedHours, 0) : 0;
    
    let html = `
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Rapport des heures - ${periodText}</title>
        <style>
          @media print {
            @page { margin: 1cm; }
            .no-print { display: none !important; }
          }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; 
            padding: 20px;
            line-height: 1.6;
            color: #333;
          }
          .header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 30px;
            border-radius: 10px;
            margin-bottom: 30px;
          }
          h1 { 
            font-size: 28px;
            margin-bottom: 10px;
          }
          .subtitle {
            opacity: 0.9;
            font-size: 18px;
          }
          .summary {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 20px;
            margin: 30px 0;
          }
          .summary-card {
            background: #f7f7f7;
            padding: 20px;
            border-radius: 8px;
            text-align: center;
          }
          .summary-value {
            font-size: 32px;
            font-weight: bold;
            color: #4a5568;
            margin: 10px 0;
          }
          .summary-label {
            color: #718096;
            font-size: 14px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          table { 
            width: 100%; 
            border-collapse: collapse; 
            margin: 30px 0;
            background: white;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            border-radius: 8px;
            overflow: hidden;
          }
          thead {
            background: #4a5568;
            color: white;
          }
          th, td { 
            padding: 12px 15px; 
            text-align: left; 
          }
          th { 
            font-weight: 600;
            text-transform: uppercase;
            font-size: 12px;
            letter-spacing: 0.5px;
          }
          tbody tr {
            border-bottom: 1px solid #e2e8f0;
          }
          tbody tr:hover {
            background: #f7fafc;
          }
          tbody tr:last-child {
            border-bottom: none;
          }
          .text-right { text-align: right; }
          .text-center { text-align: center; }
          .badge {
            display: inline-block;
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 11px;
            font-weight: 600;
          }
          .badge-green {
            background: #c6f6d5;
            color: #22543d;
          }
          .badge-blue {
            background: #bee3f8;
            color: #2c5282;
          }
          .badge-orange {
            background: #fed7aa;
            color: #7c2d12;
          }
          .footer {
            margin-top: 50px;
            padding: 20px;
            background: #f7fafc;
            border-top: 2px solid #e2e8f0;
            text-align: center;
            color: #718096;
            border-radius: 8px;
          }
          .bi-list {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            margin-top: 5px;
          }
          .bi-tag {
            background: #edf2f7;
            color: #4a5568;
            padding: 2px 6px;
            border-radius: 3px;
            font-size: 11px;
          }
          tfoot {
            background: #f7fafc;
            font-weight: bold;
          }
          tfoot td {
            padding: 15px;
            border-top: 2px solid #e2e8f0;
          }
          .day-section {
            margin: 40px 0;
            page-break-inside: avoid;
          }
          .day-header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 15px 20px;
            border-radius: 8px 8px 0 0;
            font-size: 18px;
            font-weight: bold;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .employee-day-card {
            background: white;
            border: 1px solid #e2e8f0;
            border-top: none;
            padding: 15px 20px;
            border-bottom: 1px solid #e2e8f0;
          }
          .employee-day-card:last-child {
            border-radius: 0 0 8px 8px;
          }
          .employee-day-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 10px;
            padding-bottom: 10px;
            border-bottom: 1px solid #f0f0f0;
          }
          .employee-day-name {
            font-weight: 600;
            font-size: 16px;
            color: #2d3748;
          }
          .employee-day-total {
            font-weight: bold;
            color: #4a5568;
            font-size: 16px;
          }
          .bi-detail-list {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
            gap: 8px;
            margin-top: 8px;
          }
          .bi-detail-item {
            background: #f7fafc;
            padding: 8px 12px;
            border-radius: 4px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-left: 3px solid #667eea;
          }
          .bi-detail-ref {
            font-size: 13px;
            color: #4a5568;
            font-weight: 500;
          }
          .bi-detail-hours {
            font-weight: 600;
            color: #2d3748;
            font-size: 14px;
          }
          .section-title {
            font-size: 24px;
            font-weight: bold;
            color: #2d3748;
            margin: 40px 0 20px 0;
            padding-bottom: 10px;
            border-bottom: 3px solid #667eea;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>📊 SERAM Industrie - Rapport des heures</h1>
          <div class="subtitle">Période : ${periodText}</div>
        </div>
        
        <div class="summary">
          <div class="summary-card">
            <div class="summary-label">Total des heures</div>
            <div class="summary-value">${formatHours(totalHours)}</div>
          </div>
          <div class="summary-card">
            <div class="summary-label">Heures validées</div>
            <div class="summary-value" style="color: #48bb78;">${formatHours(totalValidated)}</div>
          </div>
          <div class="summary-card">
            <div class="summary-label">Heures pointées</div>
            <div class="summary-value" style="color: #4299e1;">${formatHours(totalPointed)}</div>
          </div>
          <div class="summary-card">
            <div class="summary-label">Nombre d'employés</div>
            <div class="summary-value">${byEmployee.length}</div>
          </div>
        </div>
        
        <table>
          <thead>
            <tr>
              <th>Employé</th>
              <th class="text-center">Statut</th>
              <th class="text-center">Heures travaillées</th>
              <th class="text-center">Heures validées</th>
              <th class="text-center">Heures pointées</th>
              <th>BI/Tickets</th>
            </tr>
          </thead>
          <tbody>
    `;

    // Ajouter les lignes de données
    byEmployee.forEach(row => {
      const biList = Object.entries(row.biBreakdown || {})
        .map(([bi, hours]) => `<span class="bi-tag">${bi}: ${formatHours(hours)}</span>`)
        .join('');
      
      const statutBadge = row.statut === 'CDI' 
        ? '<span class="badge badge-green">CDI</span>' 
        : '<span class="badge badge-orange">Alternant</span>';
      
      html += `
        <tr>
          <td><strong>${row.employeeName}</strong></td>
          <td class="text-center">${statutBadge}</td>
          <td class="text-center">${formatHours(row.totalHours)}</td>
          <td class="text-center" style="color: #48bb78; font-weight: 600;">${formatHours(row.validatedHours)}</td>
          <td class="text-center" style="color: #4299e1; font-weight: 600;">${formatHours(row.pointedHours)}</td>
          <td><div class="bi-list">${biList || '<span class="bi-tag">Aucun BI</span>'}</div></td>
        </tr>
      `;
    });

    // Ajouter le total
    html += `
          </tbody>
          <tfoot>
            <tr>
              <td>TOTAL</td>
              <td></td>
              <td class="text-center">${formatHours(totalHours)}</td>
              <td class="text-center" style="color: #48bb78;">${formatHours(totalValidated)}</td>
              <td class="text-center" style="color: #4299e1;">${formatHours(totalPointed)}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>

        <h2 class="section-title">📅 Détail par jour</h2>
    `;

    // Ajouter le détail jour par jour
    const sortedDays = Object.keys(byDay).sort();

    sortedDays.forEach(dateStr => {
      const dayData = byDay[dateStr];
      const dateObj = new Date(dateStr);
      const formattedDate = dateObj.toLocaleDateString('fr-FR', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });

      // Calculer le total d'heures pour ce jour
      let dayTotal = 0;
      Object.values(dayData.employees).forEach(emp => {
        dayTotal += emp.totalHours;
      });

      html += `
        <div class="day-section">
          <div class="day-header">
            <span>${formattedDate}</span>
            <span>Total jour: ${formatHours(dayTotal)}</span>
          </div>
      `;

      // Pour chaque employé qui a travaillé ce jour
      Object.values(dayData.employees).forEach(employee => {
        // Calculer les heures par BI pour cet employé ce jour
        const biBreakdown = {};
        employee.tasks.forEach(task => {
          const biRef = task.biReference || 'Sans BI';
          if (!biBreakdown[biRef]) {
            biBreakdown[biRef] = 0;
          }
          biBreakdown[biRef] += task.hours;
        });

        html += `
          <div class="employee-day-card">
            <div class="employee-day-header">
              <span class="employee-day-name">${employee.employeeName}</span>
              <span class="employee-day-total">${formatHours(employee.totalHours)}</span>
            </div>
            <div class="bi-detail-list">
        `;

        // Afficher chaque BI avec ses heures
        Object.entries(biBreakdown).forEach(([biRef, hours]) => {
          html += `
              <div class="bi-detail-item">
                <span class="bi-detail-ref">${biRef}</span>
                <span class="bi-detail-hours">${formatHours(hours)}</span>
              </div>
          `;
        });

        html += `
            </div>
          </div>
        `;
      });

      html += `
        </div>
      `;
    });

    html += `

        <div class="footer">
          <p><strong>Rapport généré le ${new Date().toLocaleString('fr-FR')}</strong></p>
          <p>© SERAM Industrie - Dashboard de gestion</p>
          <p class="no-print" style="margin-top: 10px;">
            <small>💡 Astuce : Utilisez Ctrl+P pour imprimer ce rapport en PDF</small>
          </p>
        </div>
      </body>
      </html>
    `;

    return html;
  };

  const sendEmail = () => {
    setEmailData({
      to: 'marieraguinseram@gmail.com',
      subject: `Rapport des heures - ${getPeriodText()}`,
      message: ''
    });
    setShowEmailModal(true);
  };

 // Remplacez votre fonction handleSendEmail actuelle par celle-ci :



// Initialiser EmailJS au montage du composant si pas déjà fait
  useEffect(() => {
    if (window.emailjs && !window.emailjs._origin) {
      window.emailjs.init("qjli1bqzPr--oapvs");
      console.log("✅ EmailJS initialisé dans le composant");
    }
  }, []);

const handleSendEmail = async () => {
  if (!emailData.to || !emailData.to.includes('@')) {
    alert('Veuillez entrer une adresse email valide');
    return;
  }

  setExportLoading(true);

  try {
    // Créer le rapport détaillé en texte
    const periodText = getPeriodText();
    const emailEmployeeData = reportData?.byEmployee || reportData || [];
    const totalHours = Array.isArray(emailEmployeeData) ? emailEmployeeData.reduce((sum, r) => sum + r.totalHours, 0) : 0;
    const totalValidated = Array.isArray(emailEmployeeData) ? emailEmployeeData.reduce((sum, r) => sum + r.validatedHours, 0) : 0;
    const totalPointed = Array.isArray(emailEmployeeData) ? emailEmployeeData.reduce((sum, r) => sum + r.pointedHours, 0) : 0;
    const employeeCount = emailEmployeeData.length;

    // Créer le tableau détaillé par employé
    let tableRows = emailEmployeeData.map(row => {
      const bis = Object.entries(row.biBreakdown || {})
        .map(([bi, hours]) => `${bi}: ${formatHours(hours)}`)
        .join(' | ');

      return `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
EMPLOYÉ: ${row.employeeName}
STATUT: ${row.statut}
HEURES TRAVAILLÉES: ${formatHours(row.totalHours)}
HEURES VALIDÉES: ${formatHours(row.validatedHours)}
HEURES POINTÉES: ${formatHours(row.pointedHours)}
BI/TICKETS: ${bis || 'Aucun'}`;
    }).join('\n');

    // Créer le détail par jour
    const byDay = reportData?.byDay || {};
    const sortedDays = Object.keys(byDay).sort();

    let dayDetails = sortedDays.map(dateStr => {
      const dayData = byDay[dateStr];
      const dateObj = new Date(dateStr);
      const formattedDate = dateObj.toLocaleDateString('fr-FR', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });

      // Calculer le total du jour
      let dayTotal = 0;
      Object.values(dayData.employees).forEach(emp => {
        dayTotal += emp.totalHours;
      });

      let dayContent = `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📅 ${formattedDate.toUpperCase()}
Total jour: ${formatHours(dayTotal)}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`;

      // Ajouter les détails de chaque employé pour ce jour
      Object.values(dayData.employees).forEach(employee => {
        // Calculer les heures par BI pour cet employé ce jour
        const biBreakdown = {};
        employee.tasks.forEach(task => {
          const biRef = task.biReference || 'Sans BI';
          if (!biBreakdown[biRef]) {
            biBreakdown[biRef] = 0;
          }
          biBreakdown[biRef] += task.hours;
        });

        const biList = Object.entries(biBreakdown)
          .map(([biRef, hours]) => `  • ${biRef}: ${formatHours(hours)}`)
          .join('\n');

        dayContent += `

  👤 ${employee.employeeName}
  ⏱️  Total: ${formatHours(employee.totalHours)}
${biList}`;
      });

      return dayContent;
    }).join('\n');

    const fullMessage = `${emailData.message}

════════════════════════════════════════════════════════════════
                    SERAM INDUSTRIE - RAPPORT DES HEURES
════════════════════════════════════════════════════════════════
Période : ${periodText}


                    DÉTAIL PAR EMPLOYÉ
${tableRows}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
TOTAL GÉNÉRAL
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
TOTAL: ${formatHours(totalHours)}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━


════════════════════════════════════════════════════════════════
                    DÉTAIL PAR JOUR
════════════════════════════════════════════════════════════════
${dayDetails}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Rapport généré le ${new Date().toLocaleString('fr-FR')}
© SERAM Industrie - Dashboard de gestion`;


    
    // Paramètres pour EmailJS
    const templateParams = {
      to_email: emailData.to,
      from_name: currentUser?.name || currentUser?.prenom || 'SERAM Dashboard',
      subject: emailData.subject,
      message: fullMessage,
      period: getPeriodText(),
      total_hours: formatHours(totalHours),
      validated_hours: formatHours(totalValidated),
      employee_count: emailEmployeeData.length
    };
    
    // IMPORTANT : Utiliser window.emailjs avec la clé en 4ème paramètre
    const response = await emailjs.send(
      'service_mw8onhs',
      'template_2l9t4sb',
      templateParams,
      'qjIi1bqzPr--oapvs'
    );
    
    alert('Email envoyé avec succès !');
    setShowEmailModal(false);
    
    setEmailData({
      to: '',
      subject: `Rapport SERAM - ${new Date().toLocaleDateString('fr-FR')}`,
      message: 'Bonjour,\n\nVeuillez trouver ci-dessous le rapport détaillé des heures.'
    });
    
  } catch (error) {
    console.error('Erreur:', error);
    alert('Erreur lors de l\'envoi de l\'email');
  } finally {
    setExportLoading(false);
  }
};


  const getPeriodText = () => {
    const date = new Date(selectedDate);
    switch (selectedPeriod) {
      case 'day':
        return date.toLocaleDateString('fr-FR', { 
          weekday: 'long',
          day: '2-digit', 
          month: 'long', 
          year: 'numeric' 
        });
      case 'week':
        const weekStart = new Date(date);
        const day = weekStart.getDay();
        const diff = weekStart.getDate() - day + (day === 0 ? -6 : 1);
        weekStart.setDate(diff);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6);
        return `Semaine du ${weekStart.toLocaleDateString('fr-FR')} au ${weekEnd.toLocaleDateString('fr-FR')}`;
      case 'month':
        return date.toLocaleDateString('fr-FR', { 
          month: 'long', 
          year: 'numeric' 
        });
      default:
        return '';
    }
  };

  const navigatePeriod = (direction) => {
    const newDate = new Date(selectedDate);
    switch (selectedPeriod) {
      case 'day':
        newDate.setDate(newDate.getDate() + direction);
        break;
      case 'week':
        newDate.setDate(newDate.getDate() + (direction * 7));
        break;
      case 'month':
        newDate.setMonth(newDate.getMonth() + direction);
        break;
    }
    handleDateChange(newDate);
  };

  // Calculer les statistiques globales
  const employeeData = reportData?.byEmployee || reportData || [];
  const totalHours = Array.isArray(employeeData) ? employeeData.reduce((sum, r) => sum + r.totalHours, 0) : 0;
  const totalValidated = Array.isArray(employeeData) ? employeeData.reduce((sum, r) => sum + r.validatedHours, 0) : 0;
  const totalPointed = Array.isArray(employeeData) ? employeeData.reduce((sum, r) => sum + r.pointedHours, 0) : 0;
  const validationRate = totalHours > 0 ? (totalValidated / totalHours * 100).toFixed(1) : 0;

  return (
    <div className="space-y-6">
      {/* En-tête avec titre et actions */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <BarChart3 className="h-8 w-8 text-purple-600" />
            <div>
              <h2 className="text-2xl font-bold">Rapports et Analytics</h2>
              <p className="text-gray-600 text-sm">Analyse des heures et performances</p>
            </div>
          </div>
          
          <div className="flex gap-2">
            <button
              onClick={generatePDF}
              disabled={exportLoading || employeeData.length === 0}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {exportLoading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Génération...</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  <span>Exporter</span>
                </>
              )}
            </button>
            <button
              onClick={sendEmail}
              disabled={employeeData.length === 0}
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Mail className="h-4 w-4" />
              <span>Email</span>
            </button>
          </div>
        </div>

        {/* Filtres */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Sélection de la période */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Période</label>
            <select
              value={selectedPeriod}
              onChange={(e) => handlePeriodChange(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            >
              <option value="day">Jour</option>
              <option value="week">Semaine</option>
              <option value="month">Mois</option>
            </select>
          </div>

          {/* Sélection de l'employé */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Employé</label>
            <select
              value={selectedEmployee}
              onChange={(e) => handleEmployeeChange(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            >
              <option value="all">Tous les employés</option>
              {employees.map(emp => (
                <option key={emp.id} value={emp.id}>
                  {emp.prenom} {emp.nom}
                </option>
              ))}
            </select>
          </div>

          {/* Sélection du BI */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">BI/Ticket</label>
            <select
              value={selectedBi}
              onChange={(e) => handleBiChange(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            >
              <option value="all">Tous les BIs</option>
              {bis.map(bi => (
                <option key={bi.id} value={bi.id}>
                  {bi.reference} - {bi.clientNom}
                </option>
              ))}
            </select>
          </div>

          {/* Navigation de période */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Navigation</label>
            <div className="flex items-center gap-2">
              <button
                onClick={() => navigatePeriod(-1)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="flex-1 text-center text-sm font-medium">
                {getPeriodText()}
              </span>
              <button
                onClick={() => navigatePeriod(1)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Cartes de statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total heures</p>
              <p className="text-2xl font-bold">{formatHours(totalHours)}</p>
            </div>
            <Clock className="h-8 w-8 text-blue-600 opacity-20" />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Heures validées</p>
              <p className="text-2xl font-bold text-green-600">{formatHours(totalValidated)}</p>
            </div>
            <CheckCircle className="h-8 w-8 text-green-600 opacity-20" />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Heures pointées</p>
              <p className="text-2xl font-bold text-blue-600">{formatHours(totalPointed)}</p>
            </div>
            <Clock className="h-8 w-8 text-blue-600 opacity-20" />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Taux validation</p>
              <p className="text-2xl font-bold">{validationRate}%</p>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                <div 
                  className="bg-purple-600 h-2 rounded-full transition-all"
                  style={{ width: `${validationRate}%` }}
                />
              </div>
            </div>
            <TrendingUp className="h-8 w-8 text-purple-600 opacity-20" />
          </div>
        </div>
      </div>

      {/* Tableau des données */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-4 border-b bg-gray-50">
          <h3 className="font-semibold text-gray-900">Détail par employé</h3>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="p-4 text-left">Employé</th>
                <th className="p-4 text-center">Statut</th>
                <th className="p-4 text-center">Heures travaillées</th>
                <th className="p-4 text-center">Heures validées</th>
                <th className="p-4 text-center">Heures pointées</th>
                <th className="p-4 text-center">Nombre de tâches</th>
                <th className="p-4 text-left">BIs/Tickets</th>
              </tr>
            </thead>
            <tbody>
              {employeeData.length > 0 ? (
                employeeData.map((row, index) => {
                  const uniqueBis = Object.keys(row.biBreakdown || {});
                  
                  return (
                    <tr key={index} className="border-b hover:bg-gray-50">
                      <td className="p-4">
                        <div className="font-medium">{row.employeeName}</div>
                      </td>
                      <td className="p-4 text-center">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          row.statut === 'CDI' 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-orange-100 text-orange-800'
                        }`}>
                          {row.statut}
                        </span>
                      </td>
                      <td className="p-4 text-center font-medium">
                        {formatHours(row.totalHours)}
                      </td>
                      <td className="p-4 text-center">
                        <span className="text-green-600 font-medium">
                          {formatHours(row.validatedHours)}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <span className="text-blue-600 font-medium">
                          {formatHours(row.pointedHours)}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <span className="px-2 py-1 bg-gray-100 rounded-full">
                          {row.tasks.length}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-wrap gap-1">
                          {uniqueBis.length > 0 ? uniqueBis.slice(0, 3).map((bi, idx) => (
                            <span key={idx} className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">
                              {bi}: {formatHours(row.biBreakdown[bi])}
                            </span>
                          )) : (
                            <span className="text-gray-400 text-sm">Aucun BI</span>
                          )}
                          {uniqueBis.length > 3 && (
                            <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded text-xs">
                              +{uniqueBis.length - 3}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="p-8 text-center text-gray-500">
                    <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                    <p>Aucune donnée pour cette période</p>
                    <p className="text-sm mt-1">Essayez de modifier les filtres ci-dessus</p>
                  </td>
                </tr>
              )}
            </tbody>
            
            {employeeData.length > 0 && (
              <tfoot className="bg-gray-100 font-bold">
                <tr>
                  <td className="p-4">TOTAL</td>
                  <td className="p-4"></td>
                  <td className="p-4 text-center">{formatHours(totalHours)}</td>
                  <td className="p-4 text-center text-green-600">{formatHours(totalValidated)}</td>
                  <td className="p-4 text-center text-blue-600">{formatHours(totalPointed)}</td>
                  <td className="p-4 text-center">
                    {employeeData.reduce((sum, r) => sum + (r.tasks?.length || 0), 0)}
                  </td>
                  <td className="p-4"></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Modal Email */}
      {showEmailModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Mail className="h-5 w-5" />
                Envoyer le rapport par email
              </h3>
              <button
                onClick={() => setShowEmailModal(false)}
                className="p-1 hover:bg-gray-100 rounded transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Objet</label>
                <input
                  type="text"
                  value={emailData.subject}
                  onChange={(e) => setEmailData({...emailData, subject: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
                <textarea
                  value={emailData.message}
                  onChange={(e) => setEmailData({...emailData, message: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 resize-none"
                  rows="4"
                  placeholder="Message optionnel..."
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={handleSendEmail}
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors"
              >
                <Send className="h-4 w-4" />
                Envoyer
              </button>
              <button
                onClick={() => setShowEmailModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


const ElectricalAnalyzer = ({ user }) => {
  const [analysisType, setAnalysisType] = useState('harmonics'); // 'harmonics' ou 'power'
  const [currentStep, setCurrentStep] = useState(1);
  const [analysisData, setAnalysisData] = useState({
    measurements: [],
    phases: {},
    harmonics: {},
    general: {},
    stats: {} // Pour l'analyse de puissance
  });
  const [file, setFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [formData, setFormData] = useState({
    clientName: '',
    breakerRating: '125',
    installationType: 'Triphasé + Neutre',
    location: '',
    subscribedPower: '',
    cableLength: '50',
    voltage: '230/400',
    measurementType: 'Relevé ponctuel',
    reportDate: new Date().toISOString().split('T')[0],
    periodStart: '',
    periodEnd: ''
  });

  // Refs pour les graphiques
  const currentChartRef = useRef(null);
  const thdVoltageChartRef = useRef(null);
  const thdCurrentChartRef = useRef(null);
  const reportCurrentChartRef = useRef(null);
  const reportThdVoltageChartRef = useRef(null);
  const reportThdCurrentChartRef = useRef(null);
  
  const currentCanvasRef = useRef(null);
  const thdVoltageCanvasRef = useRef(null);
  const thdCurrentCanvasRef = useRef(null);
  const reportCurrentCanvasRef = useRef(null);
  const reportThdVoltageCanvasRef = useRef(null);
  const reportThdCurrentCanvasRef = useRef(null);

  const handleFileUpload = async (event) => {
    const uploadedFile = event.target.files[0];
    if (!uploadedFile) return;

    setFile(uploadedFile);
    setIsProcessing(true);

    try {
      const XLSX = await import('xlsx');
      
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array', cellDates: true });
          
          if (!workbook.SheetNames.includes('Mesures')) {
            alert('❌ Erreur: La feuille "Mesures" n\'a pas été trouvée dans le fichier');
            setIsProcessing(false);
            return;
          }
          
          extractMeasurements(workbook, XLSX);
          setIsProcessing(false);
        } catch (error) {
          console.error('Erreur traitement:', error);
          alert('Erreur lors du traitement du fichier: ' + error.message);
          setIsProcessing(false);
        }
      };
      reader.readAsArrayBuffer(uploadedFile);
    } catch (error) {
      console.error('Erreur import XLSX:', error);
      alert('Erreur lors de l\'import: ' + error.message);
      setIsProcessing(false);
    }
  };

  const extractMeasurements = (workbook, XLSX) => {
    const sheet = workbook.Sheets['Mesures'];
    const range = XLSX.utils.decode_range(sheet['!ref']);
    
    const measurements = [];
    
    const columns = {
      date: 'A', time: 'B',
      v1: 'C', v2: 'D', v3: 'E',
      i1: 'I', i2: 'J', i3: 'K',
      iN: 'L', pt: 'W',
      v1thd: 'BN', v2thd: 'BO', v3thd: 'BP',
      i1thd: 'BT', i2thd: 'BU', i3thd: 'BV',
      iNthd: 'BW'
    };
    
    for (let row = 3; row <= range.e.r; row++) {
      const dateCell = sheet[`${columns.date}${row + 1}`];
      const timeCell = sheet[`${columns.time}${row + 1}`];
      
      if (!dateCell || !timeCell) continue;
      
      const measurement = {
        date: dateCell.v,
        time: timeCell.v,
        v1: getCellValue(sheet, columns.v1, row),
        v2: getCellValue(sheet, columns.v2, row),
        v3: getCellValue(sheet, columns.v3, row),
        i1: getCellValue(sheet, columns.i1, row),
        i2: getCellValue(sheet, columns.i2, row),
        i3: getCellValue(sheet, columns.i3, row),
        iN: getCellValue(sheet, columns.iN, row),
        pt: getCellValue(sheet, columns.pt, row),
        v1thd: getCellValue(sheet, columns.v1thd, row),
        v2thd: getCellValue(sheet, columns.v2thd, row),
        v3thd: getCellValue(sheet, columns.v3thd, row),
        i1thd: getCellValue(sheet, columns.i1thd, row),
        i2thd: getCellValue(sheet, columns.i2thd, row),
        i3thd: getCellValue(sheet, columns.i3thd, row),
        iNthd: getCellValue(sheet, columns.iNthd, row)
      };
      
      measurements.push(measurement);
    }
    
    const stats = calculateStatistics(measurements);

    setAnalysisData({
      measurements,
      phases: stats.phases,
      harmonics: stats.harmonics,
      general: {},
      stats: stats.stats || {}
    });

    // Extraire les dates de début et fin des mesures
    const startDate = measurements[0]?.date;
    const endDate = measurements[measurements.length - 1]?.date;

    // Mettre à jour formData avec les dates de période extraites
    setFormData(prev => ({
      ...prev,
      periodStart: startDate ? formatDateForInput(startDate) : '',
      periodEnd: endDate ? formatDateForInput(endDate) : ''
    }));

    setPreviewData({
      count: measurements.length,
      period: `${formatDate(startDate)} - ${formatDate(endDate)}`,
      phases: 3,
      avgPower: stats.stats?.avgPower || 0,
      maxPower: stats.stats?.maxPower || 0
    });
  };

  const getCellValue = (sheet, col, row) => {
    const cell = sheet[`${col}${row + 1}`];
    if (!cell || cell.v === '- - -' || cell.v === '# # #') return 0;
    return parseFloat(cell.v) || 0;
  };

  const calculateStatistics = (measurements) => {
    const phases = {
      L1: { min: Infinity, max: -Infinity, sum: 0, count: 0, voltages: [], currents: [] },
      L2: { min: Infinity, max: -Infinity, sum: 0, count: 0, voltages: [], currents: [] },
      L3: { min: Infinity, max: -Infinity, sum: 0, count: 0, voltages: [], currents: [] }
    };

    const harmonics = {
      voltage: { L1: [], L2: [], L3: [] },
      current: { L1: [], L2: [], L3: [], N: [] }
    };

    // Stats pour l'analyse de puissance
    const powers = [];

    measurements.forEach(m => {
      if (m.i1 > 0) {
        phases.L1.min = Math.min(phases.L1.min, m.i1);
        phases.L1.max = Math.max(phases.L1.max, m.i1);
        phases.L1.sum += m.i1;
        phases.L1.count++;
        phases.L1.voltages.push(m.v1);
        phases.L1.currents.push(m.i1);
      }

      if (m.i2 > 0) {
        phases.L2.min = Math.min(phases.L2.min, m.i2);
        phases.L2.max = Math.max(phases.L2.max, m.i2);
        phases.L2.sum += m.i2;
        phases.L2.count++;
        phases.L2.voltages.push(m.v2);
        phases.L2.currents.push(m.i2);
      }

      if (m.i3 > 0) {
        phases.L3.min = Math.min(phases.L3.min, m.i3);
        phases.L3.max = Math.max(phases.L3.max, m.i3);
        phases.L3.sum += m.i3;
        phases.L3.count++;
        phases.L3.voltages.push(m.v3);
        phases.L3.currents.push(m.i3);
      }

      if (m.v1thd > 0) harmonics.voltage.L1.push(m.v1thd);
      if (m.v2thd > 0) harmonics.voltage.L2.push(m.v2thd);
      if (m.v3thd > 0) harmonics.voltage.L3.push(m.v3thd);
      if (m.i1thd > 0) harmonics.current.L1.push(m.i1thd);
      if (m.i2thd > 0) harmonics.current.L2.push(m.i2thd);
      if (m.i3thd > 0) harmonics.current.L3.push(m.i3thd);
      if (m.iNthd > 0) harmonics.current.N.push(m.iNthd);

      // Collecter les puissances (convertir W en kW)
      if (m.pt > 0) powers.push(m.pt / 1000);
    });

    Object.keys(phases).forEach(phase => {
      const p = phases[phase];
      p.avg = p.count > 0 ? p.sum / p.count : 0;
      p.avgVoltage = p.voltages.length > 0 ?
        p.voltages.reduce((a, b) => a + b, 0) / p.voltages.length : 0;
    });

    // Calculer les stats de puissance
    const powerStats = {
      avgPower: powers.length > 0 ? powers.reduce((a, b) => a + b, 0) / powers.length : 0,
      maxPower: powers.length > 0 ? Math.max(...powers) : 0,
      minPower: powers.length > 0 ? Math.min(...powers.filter(p => p > 0)) : 0,
      energy: powers.length > 0 ? (powers.reduce((a, b) => a + b, 0) / powers.length) * (powers.length / 60) : 0
    };

    return { phases, harmonics, stats: powerStats };
  };

  const formatDate = (date) => {
    if (date instanceof Date) {
      return date.toLocaleDateString('fr-FR');
    }
    return date;
  };

  // Formater une date pour un input type="date" (YYYY-MM-DD)
  const formatDateForInput = (date) => {
    if (date instanceof Date) {
      return date.toISOString().split('T')[0];
    }
    if (typeof date === 'string' && date.includes('/')) {
      // Format DD/MM/YYYY vers YYYY-MM-DD
      const parts = date.split('/');
      if (parts.length === 3) {
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
      }
    }
    return date || '';
  };

  // Formater une date input (YYYY-MM-DD) vers format français (DD/MM/YYYY)
  const formatInputToFrench = (dateStr) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dateStr;
  };

  const calculateThdStats = () => {
    const thdStats = {
      voltage: {},
      current: {}
    };
    
    ['L1', 'L2', 'L3'].forEach(phase => {
      const vThd = analysisData.harmonics.voltage[phase];
      const iThd = analysisData.harmonics.current[phase];
      
      thdStats.voltage[phase] = {
        avg: vThd.length > 0 ? vThd.reduce((a, b) => a + b, 0) / vThd.length : 0,
        max: vThd.length > 0 ? Math.max(...vThd) : 0,
        min: vThd.length > 0 ? Math.min(...vThd) : 0
      };
      
      thdStats.current[phase] = {
        avg: iThd.length > 0 ? iThd.reduce((a, b) => a + b, 0) / iThd.length : 0,
        max: iThd.length > 0 ? Math.max(...iThd) : 0,
        min: iThd.length > 0 ? Math.min(...iThd) : 0
      };
    });
    
    const iNThd = analysisData.harmonics.current.N;
    thdStats.current.N = {
      avg: iNThd.length > 0 ? iNThd.reduce((a, b) => a + b, 0) / iNThd.length : 0,
      max: iNThd.length > 0 ? Math.max(...iNThd) : 0,
      min: iNThd.length > 0 ? Math.min(...iNThd) : 0
    };
    
    return thdStats;
  };

  const createChart = async (canvasRef, chartRef, type) => {
    if (!canvasRef.current || analysisData.measurements.length === 0) return;
    
    try {
      const Chart = (await import('chart.js/auto')).default;
      
      if (chartRef.current) {
        chartRef.current.destroy();
      }

      const sampleSize = 500;
      const step = Math.max(1, Math.floor(analysisData.measurements.length / sampleSize));
      const sampledData = analysisData.measurements.filter((_, idx) => idx % step === 0);

      if (type === 'current') {
        chartRef.current = new Chart(canvasRef.current, {
          type: 'line',
          data: {
            labels: sampledData.map(m => m.time),
            datasets: [
              {
                label: 'I1 (A)',
                data: sampledData.map(m => m.i1),
                borderColor: '#1e88e5',
                backgroundColor: 'rgba(30, 136, 229, 0.1)',
                tension: 0.4,
                borderWidth: 2,
                pointRadius: 0
              },
              {
                label: 'I2 (A)',
                data: sampledData.map(m => m.i2),
                borderColor: '#66bb6a',
                backgroundColor: 'rgba(102, 187, 106, 0.1)',
                tension: 0.4,
                borderWidth: 2,
                pointRadius: 0
              },
              {
                label: 'I3 (A)',
                data: sampledData.map(m => m.i3),
                borderColor: '#ffc107',
                backgroundColor: 'rgba(255, 193, 7, 0.1)',
                tension: 0.4,
                borderWidth: 2,
                pointRadius: 0
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: 'top' },
              title: {
                display: true,
                text: `Évolution des courants par phase (${analysisData.measurements.length} mesures)`
              }
            },
            scales: {
              y: {
                beginAtZero: true,
                title: { display: true, text: 'Courant (A)' }
              },
              x: {
                ticks: { maxTicksLimit: 20 }
              }
            }
          }
        });
      } else if (type === 'thdVoltage') {
        chartRef.current = new Chart(canvasRef.current, {
          type: 'line',
          data: {
            labels: sampledData.map(m => m.time),
            datasets: [
              {
                label: 'THD V1 (%)',
                data: sampledData.map(m => m.v1thd),
                borderColor: '#1e88e5',
                backgroundColor: 'rgba(30, 136, 229, 0.1)',
                tension: 0.4,
                borderWidth: 2,
                pointRadius: 0
              },
              {
                label: 'THD V2 (%)',
                data: sampledData.map(m => m.v2thd),
                borderColor: '#66bb6a',
                backgroundColor: 'rgba(102, 187, 106, 0.1)',
                tension: 0.4,
                borderWidth: 2,
                pointRadius: 0
              },
              {
                label: 'THD V3 (%)',
                data: sampledData.map(m => m.v3thd),
                borderColor: '#ffc107',
                backgroundColor: 'rgba(255, 193, 7, 0.1)',
                tension: 0.4,
                borderWidth: 2,
                pointRadius: 0
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: 'top' },
              title: {
                display: true,
                text: 'Évolution du THD des tensions'
              }
            },
            scales: {
              y: {
                beginAtZero: true,
                max: 10,
                title: { display: true, text: 'THD (%)' }
              },
              x: {
                ticks: { maxTicksLimit: 20 }
              }
            }
          }
        });
      } else if (type === 'thdCurrent') {
        chartRef.current = new Chart(canvasRef.current, {
          type: 'line',
          data: {
            labels: sampledData.map(m => m.time),
            datasets: [
              {
                label: 'THD I1 (%)',
                data: sampledData.map(m => m.i1thd),
                borderColor: '#1e88e5',
                backgroundColor: 'rgba(30, 136, 229, 0.1)',
                tension: 0.4,
                borderWidth: 2,
                pointRadius: 0
              },
              {
                label: 'THD I2 (%)',
                data: sampledData.map(m => m.i2thd),
                borderColor: '#66bb6a',
                backgroundColor: 'rgba(102, 187, 106, 0.1)',
                tension: 0.4,
                borderWidth: 2,
                pointRadius: 0
              },
              {
                label: 'THD I3 (%)',
                data: sampledData.map(m => m.i3thd),
                borderColor: '#ffc107',
                backgroundColor: 'rgba(255, 193, 7, 0.1)',
                tension: 0.4,
                borderWidth: 2,
                pointRadius: 0
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: 'top' },
              title: {
                display: true,
                text: 'Évolution du THD des courants'
              }
            },
            scales: {
              y: {
                beginAtZero: true,
                title: { display: true, text: 'THD (%)' }
              },
              x: {
                ticks: { maxTicksLimit: 20 }
              }
            }
          }
        });
      } else if (type === 'power') {
        // Graphique de puissance
        chartRef.current = new Chart(canvasRef.current, {
          type: 'line',
          data: {
            labels: sampledData.map(m => m.time),
            datasets: [
              {
                label: 'Puissance (kW)',
                data: sampledData.map(m => m.pt / 1000), // Convertir W en kW
                borderColor: '#1e88e5',
                backgroundColor: 'rgba(30, 136, 229, 0.1)',
                tension: 0.4,
                borderWidth: 2,
                pointRadius: 0,
                fill: true
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: 'top' },
              title: {
                display: true,
                text: `Évolution de la puissance totale (${analysisData.measurements.length} mesures)`
              }
            },
            scales: {
              y: {
                beginAtZero: true,
                title: { display: true, text: 'Puissance (kW)' }
              },
              x: {
                ticks: { maxTicksLimit: 20 }
              }
            }
          }
        });
      }
    } catch (error) {
      console.error('Erreur création graphique:', error);
    }
  };

  useEffect(() => {
    if (currentStep === 2 && analysisData.measurements.length > 0) {
      if (analysisType === 'harmonics') {
        setTimeout(() => createChart(currentCanvasRef, currentChartRef, 'current'), 100);
      } else if (analysisType === 'power') {
        setTimeout(() => createChart(currentCanvasRef, currentChartRef, 'power'), 100);
      }
    }
    if (currentStep === 3 && analysisData.measurements.length > 0) {
      if (analysisType === 'harmonics') {
        setTimeout(() => {
          createChart(thdVoltageCanvasRef, thdVoltageChartRef, 'thdVoltage');
          createChart(thdCurrentCanvasRef, thdCurrentChartRef, 'thdCurrent');
        }, 100);
      } else if (analysisType === 'power') {
        setTimeout(() => {
          createChart(currentCanvasRef, currentChartRef, 'power');
          createChart(thdVoltageCanvasRef, thdVoltageChartRef, 'current');
        }, 100);
      }
    }
    if (currentStep === 4 && analysisData.measurements.length > 0) {
      setTimeout(() => {
        createChart(reportCurrentCanvasRef, reportCurrentChartRef, 'current');
        createChart(reportThdVoltageCanvasRef, reportThdVoltageChartRef, 'thdVoltage');
        createChart(reportThdCurrentCanvasRef, reportThdCurrentChartRef, 'thdCurrent');
      }, 200);
    }

    return () => {
      if (currentChartRef.current) currentChartRef.current.destroy();
      if (thdVoltageChartRef.current) thdVoltageChartRef.current.destroy();
      if (thdCurrentChartRef.current) thdCurrentChartRef.current.destroy();
      if (reportCurrentChartRef.current) reportCurrentChartRef.current.destroy();
      if (reportThdVoltageChartRef.current) reportThdVoltageChartRef.current.destroy();
      if (reportThdCurrentChartRef.current) reportThdCurrentChartRef.current.destroy();
    };
  }, [currentStep, analysisData.measurements, analysisType]);

  const generateReport = () => {
    // Formater la date du rapport
    const reportDateFormatted = formData.reportDate
      ? new Date(formData.reportDate).toLocaleDateString('fr-FR')
      : new Date().toLocaleDateString('fr-FR');

    // Formater la période
    const periodFormatted = (formData.periodStart && formData.periodEnd)
      ? `${formatInputToFrench(formData.periodStart)} - ${formatInputToFrench(formData.periodEnd)}`
      : previewData?.period || '';

    setAnalysisData(prev => ({
      ...prev,
      general: {
        clientName: formData.clientName || 'Client',
        breakerRating: formData.breakerRating || '125',
        installationType: formData.installationType,
        location: formData.location || 'Site principal',
        analysisDate: reportDateFormatted,
        measurementCount: prev.measurements.length,
        period: periodFormatted
      }
    }));
    setCurrentStep(4);
  };

  const handlePrint = () => {
    window.print();
  };

  const ThdInterpretation = ({ thdStats }) => {
    const maxVoltageThd = Math.max(
      thdStats.voltage.L1.max,
      thdStats.voltage.L2.max,
      thdStats.voltage.L3.max
    );
    
    const avgVoltageThd = (
      thdStats.voltage.L1.avg +
      thdStats.voltage.L2.avg +
      thdStats.voltage.L3.avg
    ) / 3;
    
    const maxCurrentThd = Math.max(
      thdStats.current.L1.max,
      thdStats.current.L2.max,
      thdStats.current.L3.max
    );
    
    const avgCurrentThd = (
      thdStats.current.L1.avg +
      thdStats.current.L2.avg +
      thdStats.current.L3.avg
    ) / 3;

    return (
      <div className="space-y-6">
        <h4 className="text-lg font-semibold text-blue-600">THD des Tensions (alimentation)</h4>
        
        {maxVoltageThd <= 5 ? (
          <div className="bg-green-50 border-l-4 border-green-500 p-4">
            <p className="font-semibold text-green-800">THD Tensions : CONFORMES</p>
            <p className="text-sm text-green-700 mt-2">
              Valeur moyenne : {avgVoltageThd.toFixed(2)}% | Valeur maximale : {maxVoltageThd.toFixed(2)}%<br/>
              Limite IEEE 519 au PCC : ≤ 5%
            </p>
            <p className="text-sm text-green-700 mt-2">
              <strong>Interprétation :</strong> La tension d'alimentation au point de mesure est de <strong>bonne qualité</strong>. 
              La charge reçoit une alimentation électrique saine avec une distorsion harmonique très faible.
            </p>
          </div>
        ) : maxVoltageThd <= 8 ? (
          <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4">
            <p className="font-semibold text-yellow-800">THD Tensions : MODÉRÉMENT ÉLEVÉ</p>
            <p className="text-sm text-yellow-700 mt-2">
              Valeur moyenne : {avgVoltageThd.toFixed(2)}% | Valeur maximale : {maxVoltageThd.toFixed(2)}%<br/>
              Limite IEEE 519 au PCC : ≤ 5%
            </p>
            <p className="text-sm text-yellow-700 mt-2">
              <strong>Interprétation :</strong> La tension d'alimentation présente une légère distorsion supérieure aux recommandations.
            </p>
          </div>
        ) : (
          <div className="bg-red-50 border-l-4 border-red-500 p-4">
            <p className="font-semibold text-red-800">THD Tensions : ÉLEVÉ</p>
            <p className="text-sm text-red-700 mt-2">
              Valeur moyenne : {avgVoltageThd.toFixed(2)}% | Valeur maximale : {maxVoltageThd.toFixed(2)}%<br/>
              Limite IEEE 519 au PCC : ≤ 5%
            </p>
            <p className="text-sm text-red-700 mt-2">
              <strong>Interprétation :</strong> La tension d'alimentation présente une distorsion importante.
            </p>
          </div>
        )}

        <h4 className="text-lg font-semibold text-orange-600 mt-6">THD des Courants (charge)</h4>
        
        {maxCurrentThd > 50 ? (
          <div className="bg-red-50 border-l-4 border-red-500 p-4">
            <p className="font-semibold text-red-800">THD Courants : CRITIQUE</p>
            <p className="text-sm text-red-700 mt-2">
              Valeur moyenne : {avgCurrentThd.toFixed(1)}% | Valeur maximale : {maxCurrentThd.toFixed(1)}%
            </p>
            <p className="text-sm text-red-700 mt-2">
              <strong>Interprétation :</strong> Les courants présentent une <strong>forte distorsion harmonique</strong>. 
              Ces mesures ont été effectuées au niveau de la charge. Le taux de distorsion élevé indique que 
              <strong> c'est la charge qui génère des harmoniques</strong>.
            </p>
          </div>
        ) : maxCurrentThd > 20 ? (
          <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4">
            <p className="font-semibold text-yellow-800">THD Courants : ÉLEVÉ</p>
            <p className="text-sm text-yellow-700 mt-2">
              Valeur moyenne : {avgCurrentThd.toFixed(1)}% | Valeur maximale : {maxCurrentThd.toFixed(1)}%
            </p>
            <p className="text-sm text-yellow-700 mt-2">
              <strong>Interprétation :</strong> Les courants de la charge présentent une distorsion harmonique significative.
            </p>
          </div>
        ) : (
          <div className="bg-green-50 border-l-4 border-green-500 p-4">
            <p className="font-semibold text-green-800">THD Courants : ACCEPTABLE</p>
            <p className="text-sm text-green-700 mt-2">
              Valeur moyenne : {avgCurrentThd.toFixed(1)}% | Valeur maximale : {maxCurrentThd.toFixed(1)}%
            </p>
            <p className="text-sm text-green-700 mt-2">
              <strong>Interprétation :</strong> Les courants de la charge présentent une distorsion harmonique modérée.
            </p>
          </div>
        )}

        <h4 className="text-lg font-semibold text-purple-600 mt-6">Analyse croisée Tension / Courant</h4>
        
        {maxCurrentThd > 30 && maxVoltageThd < 5 && (
          <div className="bg-blue-50 border-l-4 border-blue-500 p-4">
            <p className="font-semibold text-blue-800 mb-3">Configuration détectée : Charge polluante sur réseau sain</p>
            <div className="bg-white rounded p-3 mb-3">
              <div className="flex justify-between items-center mb-2">
                <span className="font-medium">THD Tension (alimentation)</span>
                <span className="text-green-600 font-bold">{maxVoltageThd.toFixed(2)}% (FAIBLE)</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-medium">THD Courant (charge)</span>
                <span className="text-red-600 font-bold">{maxCurrentThd.toFixed(1)}% (ÉLEVÉ)</span>
              </div>
            </div>
            <p className="text-sm text-blue-700">
              <strong>Conclusion :</strong><br/>
              • La machine <strong>NE reçoit PAS</strong> une tension perturbée<br/>
              • C'est la machine qui <strong>GÉNÈRE</strong> des harmoniques de courant<br/>
              • Ces harmoniques remontent vers le réseau
            </p>
          </div>
        )}

        {thdStats.current.N.max > 50 && (
          <div className="bg-red-50 border-l-4 border-red-500 p-4 mt-4">
            <p className="font-semibold text-red-800">THD Neutre CRITIQUE : {thdStats.current.N.max.toFixed(1)}%</p>
            <p className="text-sm text-red-700 mt-2">
              Le conducteur neutre est soumis à une distorsion harmonique importante. 
              Vérifier le dimensionnement (section ≥ phases, voire 1.5× pour harmoniques de rang 3).
            </p>
          </div>
        )}
      </div>
    );
  };

  const Recommendations = ({ thdStats }) => {
    const maxCurrentThd = Math.max(
      thdStats.current.L1.max,
      thdStats.current.L2.max,
      thdStats.current.L3.max
    );

    return (
      <div className="space-y-4">
        {maxCurrentThd > 50 ? (
          <div className="bg-red-50 border-l-4 border-red-500 p-6">
            <h3 className="text-lg font-semibold text-red-800 mb-3">🚨 URGENT - Pollution harmonique critique</h3>
            <p className="text-red-700 mb-3">
              Les THD courants atteignent {maxCurrentThd.toFixed(1)}%, ce qui est extrêmement élevé.
            </p>
            <h4 className="font-semibold text-red-800 mb-2">Actions immédiates requises :</h4>
            <ul className="list-disc list-inside text-red-700 space-y-1 ml-4 text-sm">
              <li>Vérifier l'échauffement des conducteurs de la charge</li>
              <li>Évaluer le vieillissement prématuré de l'équipement</li>
              <li>Dimensionnement adapté des protections et câbles</li>
              <li>Considérer l'impact sur le rendement de la charge</li>
              <li>Si plusieurs charges similaires, étudier l'installation de filtres</li>
            </ul>
          </div>
        ) : maxCurrentThd > 20 ? (
          <div className="bg-yellow-50 border-l-4 border-yellow-500 p-6">
            <h3 className="text-lg font-semibold text-yellow-800 mb-3">⚠️ Pollution harmonique importante</h3>
            <p className="text-yellow-700 mb-3">THD courants élevés ({maxCurrentThd.toFixed(1)}%).</p>
            <ul className="list-disc list-inside text-yellow-700 space-y-1 ml-4 text-sm">
              <li>Vérifier le dimensionnement du câblage et des protections</li>
              <li>Effectuer des contrôles thermiques périodiques</li>
              <li>Documenter ces valeurs pour le suivi</li>
            </ul>
          </div>
        ) : (
          <div className="bg-green-50 border-l-4 border-green-500 p-6">
            <h3 className="text-lg font-semibold text-green-800 mb-3">✅ BONNES PRATIQUES</h3>
            <ul className="list-disc list-inside text-green-700 space-y-1 ml-4 text-sm">
              <li>Maintenir une surveillance périodique</li>
              <li>Documenter les valeurs pour référence future</li>
              <li>En cas de modification, réévaluer les mesures</li>
            </ul>
          </div>
        )}

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-3">Références normatives</h3>
          <ul className="list-disc list-inside text-blue-800 space-y-1 ml-4 text-sm">
            <li><strong>IEEE 519-2014 :</strong> Recommended Practice for Harmonic Control in Electric Power Systems</li>
            <li><strong>EN 50160 :</strong> Caractéristiques de la tension fournie par les réseaux publics</li>
            <li><strong>IEC 61000-2-2 :</strong> Niveaux de compatibilité pour les perturbations conduites</li>
            <li><strong>NF C 15-100 :</strong> Installations électriques à basse tension</li>
          </ul>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
       {/* Styles d'impression */}
    <style dangerouslySetInnerHTML={{__html: `
      @media print {
        .no-print, nav, header:not(.print-header), button, .stepper {
          display: none !important;
        }
        body {
          background: white !important;
          print-color-adjust: exact;
          -webkit-print-color-adjust: exact;
        }
        .print-section {
          page-break-inside: avoid;
          break-inside: avoid;
        }
        .page-break-before {
          page-break-before: always;
          break-before: always;
        }
        h2, h3, h4 {
          page-break-after: avoid;
          break-after: avoid;
        }
        table {
          page-break-inside: avoid;
          break-inside: avoid;
        }
        .chart-section {
          page-break-inside: avoid;
          break-inside: avoid;
        }
        @page {
          size: A4;
          margin: 15mm;
        }
        .space-y-6 > * + * {
          margin-top: 1rem !important;
        }
      }
    `}} />
    
    {/* Header */}
      <div className="bg-gradient-to-r from-purple-600 to-purple-800 rounded-xl p-6 text-white no-print">
        <div className="flex items-center space-x-3">
          <Zap className="h-10 w-10" />
          <div>
            <h1 className="text-3xl font-bold">Analyseur Électrique</h1>
            <p className="text-purple-100">
              {analysisType === 'harmonics'
                ? 'Analyse de qualité d\'énergie et harmoniques (THD)'
                : 'Analyse de consommation et puissance'}
            </p>
          </div>
        </div>
      </div>

      {/* Sélecteur de type d'analyse */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 no-print">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Type d'analyse</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            onClick={() => {
              setAnalysisType('harmonics');
              setCurrentStep(1);
              setFile(null);
              setPreviewData(null);
            }}
            className={`p-6 rounded-xl border-2 transition-all ${
              analysisType === 'harmonics'
                ? 'border-purple-600 bg-purple-50 shadow-md'
                : 'border-gray-200 hover:border-purple-300 hover:bg-gray-50'
            }`}
          >
            <div className="flex items-center space-x-3">
              <Zap className={`h-8 w-8 ${analysisType === 'harmonics' ? 'text-purple-600' : 'text-gray-400'}`} />
              <div className="text-left">
                <h4 className={`text-lg font-semibold ${analysisType === 'harmonics' ? 'text-purple-900' : 'text-gray-700'}`}>
                  Analyse Harmonique
                </h4>
                <p className={`text-sm ${analysisType === 'harmonics' ? 'text-purple-700' : 'text-gray-500'}`}>
                  THD tensions/courants, qualité d'énergie
                </p>
              </div>
            </div>
          </button>

          <button
            onClick={() => {
              setAnalysisType('power');
              setCurrentStep(1);
              setFile(null);
              setPreviewData(null);
            }}
            className={`p-6 rounded-xl border-2 transition-all ${
              analysisType === 'power'
                ? 'border-blue-600 bg-blue-50 shadow-md'
                : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'
            }`}
          >
            <div className="flex items-center space-x-3">
              <BarChart3 className={`h-8 w-8 ${analysisType === 'power' ? 'text-blue-600' : 'text-gray-400'}`} />
              <div className="text-left">
                <h4 className={`text-lg font-semibold ${analysisType === 'power' ? 'text-blue-900' : 'text-gray-700'}`}>
                  Analyse de Puissance
                </h4>
                <p className={`text-sm ${analysisType === 'power' ? 'text-blue-700' : 'text-gray-500'}`}>
                  Consommation, équilibre des phases
                </p>
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Stepper */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 no-print">
        <div className="flex justify-between items-center">
          {(analysisType === 'harmonics'
            ? [
                { num: 1, label: 'Import' },
                { num: 2, label: 'Analyse' },
                { num: 3, label: 'Harmoniques' },
                { num: 4, label: 'Rapport' }
              ]
            : [
                { num: 1, label: 'Import' },
                { num: 2, label: 'Analyse' },
                { num: 3, label: 'Rapport' }
              ]
          ).map((step, idx, arr) => (
            <div key={step.num} className="flex items-center flex-1">
              <div
                className={`flex items-center space-x-2 ${
                  currentStep === step.num
                    ? 'text-purple-600'
                    : currentStep > step.num
                    ? 'text-green-600'
                    : 'text-gray-400'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
                    currentStep === step.num
                      ? 'bg-purple-600 text-white'
                      : currentStep > step.num
                      ? 'bg-green-600 text-white'
                      : 'bg-gray-200 text-gray-600'
                  }`}
                >
                  {step.num}
                </div>
                <span className="font-medium hidden md:inline">{step.label}</span>
              </div>
              {idx < arr.length - 1 && (
                <div className="flex-1 h-0.5 bg-gray-300 mx-4"></div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Section 1: Upload */}
      {currentStep === 1 && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
          <h2 className="text-2xl font-semibold text-gray-900 mb-6 text-center">
            📊 Importez vos données de mesure
          </h2>

          <div
            className="border-4 border-dashed border-purple-300 rounded-lg p-12 text-center bg-purple-50 hover:bg-purple-100 transition-colors cursor-pointer"
            onClick={() => document.getElementById('excelFile').click()}
          >
            <Upload className="h-16 w-16 text-purple-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-purple-900 mb-2">
              Glissez votre fichier Excel ici
            </h3>
            <p className="text-gray-600 mb-4">
              Format attendu: Feuille "Mesures" avec colonnes Date, Heure, V1-V3, I1-I3, THD...
            </p>
            <button className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium">
              Parcourir les fichiers
            </button>
            <input
              type="file"
              id="excelFile"
              accept=".xlsx,.xls"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>

          {isProcessing && (
            <div className="mt-6 text-center">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
              <p className="mt-2 text-gray-600">Traitement en cours...</p>
            </div>
          )}

          {previewData && !isProcessing && (
            <div className="mt-6">
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                <div className="flex items-center space-x-3">
                  <FileText className="h-6 w-6 text-green-600" />
                  <div>
                    <p className="font-medium text-green-900">{file?.name}</p>
                    <p className="text-sm text-green-700">
                      Fichier chargé avec succès - {previewData.count.toLocaleString()} mesures
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  📋 Aperçu des données
                </h3>
                <div className={`grid grid-cols-1 ${analysisType === 'power' ? 'md:grid-cols-4' : 'md:grid-cols-3'} gap-4`}>
                  <div className="bg-blue-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-600">Nombre de mesures</p>
                    <p className="text-2xl font-bold text-blue-600">
                      {previewData.count.toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-green-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-600">Période d'analyse</p>
                    <p className="text-sm font-semibold text-green-700">
                      {formData.periodStart && formData.periodEnd
                        ? `${formatInputToFrench(formData.periodStart)} - ${formatInputToFrench(formData.periodEnd)}`
                        : previewData.period}
                    </p>
                  </div>
                  <div className="bg-purple-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-600">Phases détectées</p>
                    <p className="text-2xl font-bold text-purple-600">
                      {previewData.phases}
                    </p>
                  </div>
                  {analysisType === 'power' && (
                    <>
                      <div className="bg-orange-50 p-4 rounded-lg">
                        <p className="text-sm text-gray-600">Puissance moyenne</p>
                        <p className="text-2xl font-bold text-orange-600">
                          {previewData.avgPower?.toFixed(2) || '0'} kW
                        </p>
                      </div>
                      <div className="bg-red-50 p-4 rounded-lg">
                        <p className="text-sm text-gray-600">Puissance maximale</p>
                        <p className="text-2xl font-bold text-red-600">
                          {previewData.maxPower?.toFixed(2) || '0'} kW
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-6 flex justify-center">
                <button
                  onClick={() => setCurrentStep(2)}
                  className="bg-green-600 hover:bg-green-700 text-white px-8 py-3 rounded-lg font-medium flex items-center space-x-2"
                >
                  <span>Continuer l'analyse</span>
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Section 2: Analyse détaillée */}
      {currentStep === 2 && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
          <h2 className="text-2xl font-semibold text-gray-900 mb-6">
             Analyse détaillée des mesures
          </h2>

          {/* Formulaire commun pour les deux types d'analyse */}
          <div className="bg-gray-50 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">⚙️ Informations générales</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Nom du client
                </label>
                <input
                  type="text"
                  value={formData.clientName}
                  onChange={(e) => setFormData({...formData, clientName: e.target.value})}
                  placeholder="Nom de l'entreprise"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Site / Emplacement
                </label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({...formData, location: e.target.value})}
                  placeholder="Localisation"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Calibre du disjoncteur (A)
                </label>
                <input
                  type="number"
                  value={formData.breakerRating}
                  onChange={(e) => setFormData({...formData, breakerRating: e.target.value})}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Type d'installation
                </label>
                <select
                  value={formData.installationType}
                  onChange={(e) => setFormData({...formData, installationType: e.target.value})}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                >
                  <option>Triphasé + Neutre</option>
                  <option>Triphasé</option>
                  <option>Monophasé</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Date du rapport
                </label>
                <input
                  type="date"
                  value={formData.reportDate}
                  onChange={(e) => setFormData({...formData, reportDate: e.target.value})}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Début de période
                </label>
                <input
                  type="date"
                  value={formData.periodStart}
                  onChange={(e) => setFormData({...formData, periodStart: e.target.value})}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Fin de période
                </label>
                <input
                  type="date"
                  value={formData.periodEnd}
                  onChange={(e) => setFormData({...formData, periodEnd: e.target.value})}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                />
              </div>
              {analysisType === 'power' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Puissance souscrite (kW)
                    </label>
                    <input
                      type="number"
                      value={formData.subscribedPower}
                      onChange={(e) => setFormData({...formData, subscribedPower: e.target.value})}
                      placeholder="Ex: 150"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Longueur de câble estimée (m)
                    </label>
                    <input
                      type="number"
                      value={formData.cableLength}
                      onChange={(e) => setFormData({...formData, cableLength: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Tension nominale
                    </label>
                    <select
                      value={formData.voltage}
                      onChange={(e) => setFormData({...formData, voltage: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                    >
                      <option value="230/400">230V/400V (Standard EU)</option>
                      <option value="220/380">220V/380V</option>
                      <option value="240/415">240V/415V</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Type de mesure
                    </label>
                    <select
                      value={formData.measurementType}
                      onChange={(e) => setFormData({...formData, measurementType: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                    >
                      <option value="Relevé ponctuel">Relevé ponctuel</option>
                      <option value="Suivi continu">Suivi continu</option>
                      <option value="Audit énergétique">Audit énergétique</option>
                    </select>
                  </div>
                </>
              )}
            </div>
          </div>

          {analysisType === 'power' && (
            <>
              {/* Statistiques de consommation */}
              <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4"> Statistiques de consommation</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="bg-blue-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-600">Consommation moyenne</p>
                    <p className="text-2xl font-bold text-blue-600">
                      {analysisData.stats.avgPower?.toFixed(2) || '0'} kW
                    </p>
                  </div>
                  <div className="bg-green-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-600">Puissance maximale</p>
                    <p className="text-2xl font-bold text-green-600">
                      {analysisData.stats.maxPower?.toFixed(2) || '0'} kW
                    </p>
                  </div>
                  <div className="bg-purple-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-600">Puissance minimale</p>
                    <p className="text-2xl font-bold text-purple-600">
                      {analysisData.stats.minPower?.toFixed(2) || '0'} kW
                    </p>
                  </div>
                  <div className="bg-orange-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-600">Énergie totale estimée</p>
                    <p className="text-2xl font-bold text-orange-600">
                      {analysisData.stats.energy?.toFixed(2) || '0'} kWh
                    </p>
                  </div>
                </div>
              </div>

              {/* Graphiques */}
              <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4"> Évolution de la puissance</h3>
                <div style={{ height: '400px' }}>
                  <canvas ref={currentCanvasRef}></canvas>
                </div>
              </div>

              <div className="flex space-x-4">
                <button
                  onClick={() => setCurrentStep(1)}
                  className="bg-gray-600 hover:bg-gray-700 text-white px-6 py-3 rounded-lg font-medium"
                >
                  ← Retour
                </button>
                <button
                  onClick={() => setCurrentStep(3)}
                  className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-medium flex-1"
                >
                  Générer le rapport →
                </button>
              </div>
            </>
          )}

          {analysisType === 'harmonics' && (
            <>
              {/* Contenu pour analyse harmonique */}
              <div className="bg-gray-50 rounded-lg p-6 mb-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">⚡ Statistiques par phase</h3>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-purple-600 text-white">
                      <tr>
                        <th className="px-4 py-3 text-left">Phase</th>
                        <th className="px-4 py-3 text-right">I Min (A)</th>
                        <th className="px-4 py-3 text-right">I Moy (A)</th>
                        <th className="px-4 py-3 text-right">I Max (A)</th>
                        <th className="px-4 py-3 text-right">V Moy (V)</th>
                        <th className="px-4 py-3 text-right">P Moy (kW)</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      {Object.keys(analysisData.phases).map((phase, idx) => {
                        const p = analysisData.phases[phase];
                        const powerKw = (p.avgVoltage * p.avg / 1000);
                        return (
                          <tr key={phase} className={idx % 2 === 0 ? 'bg-gray-50' : 'bg-white'}>
                            <td className="px-4 py-3 font-semibold">{phase}</td>
                            <td className="px-4 py-3 text-right">{p.min.toFixed(2)}</td>
                            <td className="px-4 py-3 text-right">{p.avg.toFixed(2)}</td>
                            <td className="px-4 py-3 text-right">{p.max.toFixed(2)}</td>
                            <td className="px-4 py-3 text-right">{p.avgVoltage.toFixed(1)}</td>
                            <td className="px-4 py-3 text-right">{powerKw.toFixed(2)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4"> Graphique des courants</h3>
                <div style={{ height: '400px' }}>
                  <canvas ref={currentCanvasRef}></canvas>
                </div>
              </div>

              <div className="flex space-x-4">
                <button
                  onClick={() => setCurrentStep(1)}
                  className="bg-gray-600 hover:bg-gray-700 text-white px-6 py-3 rounded-lg font-medium"
                >
                  ← Retour
                </button>
                <button
                  onClick={() => setCurrentStep(3)}
                  className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-medium flex-1"
                >
                  Analyse harmoniques →
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Section 3: Analyse harmoniques OU Rapport de puissance */}
      {currentStep === 3 && analysisType === 'harmonics' && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
          <h2 className="text-2xl font-semibold text-gray-900 mb-6">
             Analyse des harmoniques (THD)
          </h2>

          {(() => {
            const thdStats = calculateThdStats();
            const maxCurrentThd = Math.max(
              thdStats.current.L1.max,
              thdStats.current.L2.max,
              thdStats.current.L3.max
            );
            const maxVoltageThd = Math.max(
              thdStats.voltage.L1.max,
              thdStats.voltage.L2.max,
              thdStats.voltage.L3.max
            );

            return (
              <>
                {maxCurrentThd > 50 && (
                  <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6">
                    <div className="flex">
                      <AlertCircle className="h-6 w-6 text-red-500" />
                      <div className="ml-3">
                        <h3 className="text-red-800 font-semibold">THD Courant CRITIQUE</h3>
                        <p className="text-red-700 text-sm mt-1">
                          Le THD des courants atteint {maxCurrentThd.toFixed(1)}% - Action immédiate requise
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {maxVoltageThd > 5 && (
                  <div className="bg-orange-50 border-l-4 border-orange-500 p-4 mb-6">
                    <div className="flex">
                      <AlertCircle className="h-6 w-6 text-orange-500" />
                      <div className="ml-3">
                        <h3 className="text-orange-800 font-semibold">THD Tension hors norme</h3>
                        <p className="text-orange-700 text-sm mt-1">
                          THD tension: {maxVoltageThd.toFixed(1)}% &gt; 5% (limite IEEE 519)
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-3">THD des tensions (qualité alimentation)</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {['L1', 'L2', 'L3'].map(phase => {
                      const stat = thdStats.voltage[phase];
                      const severity = stat.max > 5 ? 'red' : stat.max > 3 ? 'yellow' : 'green';
                      const bgColor = severity === 'red' ? 'bg-red-50 border-red-300' : 
                                     severity === 'yellow' ? 'bg-yellow-50 border-yellow-300' : 
                                     'bg-green-50 border-green-300';
                      const textColor = severity === 'red' ? 'text-red-600' : 
                                       severity === 'yellow' ? 'text-yellow-600' : 
                                       'text-green-600';
                      
                      return (
                        <div key={phase} className={`${bgColor} border-2 rounded-lg p-4`}>
                          <p className="text-sm text-gray-600">V{phase.replace('L', '')} THD</p>
                          <p className={`text-3xl font-bold ${textColor}`}>
                            {stat.avg.toFixed(1)}%
                          </p>
                          <p className="text-sm text-gray-500">Max: {stat.max.toFixed(1)}%</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-3">THD des courants (génération harmoniques)</h3>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    {['L1', 'L2', 'L3', 'N'].map(phase => {
                      const stat = thdStats.current[phase];
                      const severity = stat.max > 50 ? 'red' : stat.max > 20 ? 'yellow' : 'green';
                      const bgColor = severity === 'red' ? 'bg-red-50 border-red-300' : 
                                     severity === 'yellow' ? 'bg-yellow-50 border-yellow-300' : 
                                     'bg-green-50 border-green-300';
                      const textColor = severity === 'red' ? 'text-red-600' : 
                                       severity === 'yellow' ? 'text-yellow-600' : 
                                       'text-green-600';
                      
                      return (
                        <div key={phase} className={`${bgColor} border-2 rounded-lg p-4`}>
                          <p className="text-sm text-gray-600">
                            I{phase === 'N' ? 'Neutre' : phase.replace('L', '')} THD
                          </p>
                          <p className={`text-3xl font-bold ${textColor}`}>
                            {stat.avg.toFixed(1)}%
                          </p>
                          <p className="text-sm text-gray-500">Max: {stat.max.toFixed(1)}%</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Graphique THD Tensions dans le temps
                  </h3>
                  <div style={{ height: '400px' }}>
                    <canvas ref={thdVoltageCanvasRef}></canvas>
                  </div>
                </div>

                <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Graphique THD Courants dans le temps
                  </h3>
                  <div style={{ height: '400px' }}>
                    <canvas ref={thdCurrentCanvasRef}></canvas>
                  </div>
                </div>
              </>
            );
          })()}

          <div className="flex space-x-4">
            <button
              onClick={() => setCurrentStep(2)}
              className="bg-gray-600 hover:bg-gray-700 text-white px-6 py-3 rounded-lg font-medium"
            >
              ← Retour
            </button>
            <button
              onClick={generateReport}
              className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-medium flex-1"
            >
              Générer le rapport →
            </button>
          </div>
        </div>
      )}

      {/* Section 3 pour l'analyse de puissance: Rapport simple */}
      {currentStep === 3 && analysisType === 'power' && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
          {/* Styles d'impression spécifiques pour le rapport de puissance */}
          <style dangerouslySetInnerHTML={{__html: `
            @media print {
              .no-print {
                display: none !important;
              }
              body {
                print-color-adjust: exact;
                -webkit-print-color-adjust: exact;
              }
              .print-avoid-break {
                page-break-inside: avoid;
                break-inside: avoid;
              }
              .page-break-before {
                page-break-before: always;
                break-before: always;
              }
              @page {
                size: A4;
                margin: 15mm;
              }
              .chart-container {
                page-break-inside: avoid;
                break-inside: avoid;
                margin-bottom: 20px;
                max-width: 100%;
                width: 100%;
                overflow: hidden;
                box-sizing: border-box;
              }
              .chart-container > div {
                max-width: 100% !important;
                width: 100% !important;
                height: 280px !important;
                box-sizing: border-box;
              }
              .chart-container canvas {
                max-width: 100% !important;
                width: 100% !important;
                height: auto !important;
                box-sizing: border-box;
              }
              .bg-white.rounded-lg {
                max-width: 100%;
                overflow: hidden;
                box-sizing: border-box;
              }
              /* Réduire le padding pour l'impression */
              .print-section, .print-avoid-break {
                padding-left: 1rem !important;
                padding-right: 1rem !important;
              }
            }
          `}} />

          <h2 className="text-2xl font-semibold text-gray-900 mb-6 no-print">
             Rapport d'analyse de puissance
          </h2>

          <div className="bg-gradient-to-r from-blue-600 to-green-500 rounded-xl p-8 text-white text-center mb-6 print-avoid-break">
            <h1 className="text-4xl font-bold mb-2">SERAM INDUSTRIE</h1>
            <h2 className="text-2xl mb-2">RELEVÉ DE CONSOMMATION ÉLECTRIQUE</h2>
            <p className="text-lg">Analyse détaillée des consommations et puissances</p>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6 print-avoid-break">
            <h3 className="text-xl font-semibold text-gray-900 mb-4">Informations générales</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 font-semibold">Client</p>
                <p className="text-lg text-gray-900">{formData.clientName || 'Non renseigné'}</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 font-semibold">Site / Emplacement</p>
                <p className="text-lg text-gray-900">{formData.location || 'Non renseigné'}</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 font-semibold">Type d'installation</p>
                <p className="text-lg text-gray-900">{formData.installationType}</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 font-semibold">Calibre disjoncteur</p>
                <p className="text-lg text-gray-900">{formData.breakerRating} A</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 font-semibold">Période d'analyse</p>
                <p className="text-lg text-gray-900">
                  {formData.periodStart && formData.periodEnd
                    ? `${formatInputToFrench(formData.periodStart)} - ${formatInputToFrench(formData.periodEnd)}`
                    : previewData?.period || 'N/A'}
                </p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 font-semibold">Nombre de mesures</p>
                <p className="text-lg text-gray-900">{analysisData.measurements.length.toLocaleString()}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6 print-avoid-break">
            <h3 className="text-xl font-semibold text-gray-900 mb-4">Synthèse des consommations</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-blue-50 p-6 rounded-lg">
                <p className="text-sm text-gray-600">Puissance moyenne</p>
                <p className="text-3xl font-bold text-blue-600">{analysisData.stats.avgPower?.toFixed(2) || '0'} kW</p>
              </div>
              <div className="bg-green-50 p-6 rounded-lg">
                <p className="text-sm text-gray-600">Puissance maximale</p>
                <p className="text-3xl font-bold text-green-600">{analysisData.stats.maxPower?.toFixed(2) || '0'} kW</p>
              </div>
              <div className="bg-purple-50 p-6 rounded-lg">
                <p className="text-sm text-gray-600">Puissance minimale</p>
                <p className="text-3xl font-bold text-purple-600">{analysisData.stats.minPower?.toFixed(2) || '0'} kW</p>
              </div>
              <div className="bg-orange-50 p-6 rounded-lg">
                <p className="text-sm text-gray-600">Énergie totale</p>
                <p className="text-3xl font-bold text-orange-600">{analysisData.stats.energy?.toFixed(2) || '0'} kWh</p>
              </div>
            </div>
          </div>

          {/* Graphiques d'analyse */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6 chart-container print-avoid-break">
            <h3 className="text-xl font-semibold text-gray-900 mb-4"> Évolution de la puissance totale</h3>
            <div style={{ height: '350px', maxWidth: '100%', width: '100%', position: 'relative', overflow: 'hidden' }}>
              <canvas ref={currentCanvasRef} style={{ maxWidth: '100%', width: '100%' }}></canvas>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6 chart-container print-avoid-break page-break-before">
            <h3 className="text-xl font-semibold text-gray-900 mb-4"> Évolution des courants par phase</h3>
            <div style={{ height: '350px', maxWidth: '100%', width: '100%', position: 'relative', overflow: 'hidden' }}>
              <canvas ref={thdVoltageCanvasRef} style={{ maxWidth: '100%', width: '100%' }}></canvas>
            </div>
          </div>

          {/* Résumé Exécutif */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6 print-avoid-break">
            <h3 className="text-xl font-semibold text-gray-900 mb-4 border-b-2 border-blue-600 pb-2">Résumé Exécutif</h3>

            {(() => {
              const avgI1 = analysisData.phases.L1?.avg || 0;
              const avgI2 = analysisData.phases.L2?.avg || 0;
              const avgI3 = analysisData.phases.L3?.avg || 0;
              const maxCurrent = Math.max(avgI1, avgI2, avgI3);
              const minCurrent = Math.min(avgI1, avgI2, avgI3);
              const imbalance = maxCurrent > 0 ? ((maxCurrent - minCurrent) / maxCurrent * 100) : 0;
              const variation = analysisData.stats.maxPower > 0 ?
                ((analysisData.stats.maxPower - analysisData.stats.minPower) / analysisData.stats.avgPower * 100) : 0;

              return (
                <div className="space-y-4">
                  <div className="bg-blue-50 border-l-4 border-blue-600 p-4">
                    <p className="font-semibold text-blue-900 mb-2">État général</p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                      <div>
                        <span className="text-gray-600">Puissance moyenne :</span>
                        <span className="font-bold text-blue-900 ml-2">{analysisData.stats.avgPower?.toFixed(2)} kW</span>
                      </div>
                      <div>
                        <span className="text-gray-600">Puissance maximale :</span>
                        <span className="font-bold text-blue-900 ml-2">{analysisData.stats.maxPower?.toFixed(2)} kW</span>
                      </div>
                      <div>
                        <span className="text-gray-600">Période analysée :</span>
                        <span className="font-bold text-blue-900 ml-2">{analysisData.measurements.length} mesures</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Synthèse des Observations */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6 print-avoid-break">
            <h3 className="text-xl font-semibold text-gray-900 mb-4 border-b-2 border-blue-600 pb-2">Synthèse des Observations</h3>

            {(() => {
              const variation = analysisData.stats.maxPower > 0 ?
                ((analysisData.stats.maxPower - analysisData.stats.minPower) / analysisData.stats.avgPower * 100) : 0;
              const avgI1 = analysisData.phases.L1?.avg || 0;
              const avgI2 = analysisData.phases.L2?.avg || 0;
              const avgI3 = analysisData.phases.L3?.avg || 0;
              const maxCurrent = Math.max(avgI1, avgI2, avgI3);
              const minCurrent = Math.min(avgI1, avgI2, avgI3);
              const imbalance = maxCurrent > 0 ? ((maxCurrent - minCurrent) / maxCurrent * 100) : 0;

              return (
                <div className="space-y-4">
                  <div className="bg-gray-50 p-4 rounded-lg border-l-4 border-blue-600">
                    <h4 className="font-semibold text-gray-900 mb-2">Profil de consommation</h4>
                    <p className="text-gray-700 text-sm">
                      La puissance moyenne relevée est de <strong>{analysisData.stats.avgPower?.toFixed(2)} kW</strong> avec des variations de <strong>{variation.toFixed(1)}%</strong> entre les valeurs minimales ({analysisData.stats.minPower?.toFixed(2)} kW) et maximales ({analysisData.stats.maxPower?.toFixed(2)} kW).
                    </p>
                  </div>

                  <div className="bg-gray-50 p-4 rounded-lg border-l-4 border-blue-600">
                    <h4 className="font-semibold text-gray-900 mb-2">Équilibre des phases</h4>
                    <p className="text-gray-700 text-sm mb-2">
                      Le déséquilibre entre les phases est de <strong>{imbalance.toFixed(1)}%</strong>, ce qui est considéré comme <strong>{imbalance < 5 ? 'excellent' : imbalance < 10 ? 'bon' : imbalance < 20 ? 'acceptable' : 'à améliorer'}</strong>.
                    </p>
                    <ul className="list-disc list-inside text-sm text-gray-700 ml-4">
                      <li>Phase 1 : {avgI1.toFixed(2)} A (moyenne)</li>
                      <li>Phase 2 : {avgI2.toFixed(2)} A (moyenne)</li>
                      <li>Phase 3 : {avgI3.toFixed(2)} A (moyenne)</li>
                    </ul>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Points d'Attention */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6 print-avoid-break page-break-before">
            <h3 className="text-xl font-semibold text-gray-900 mb-4 border-b-2 border-blue-600 pb-2">Points d'Attention</h3>

            {(() => {
              const avgI1 = analysisData.phases.L1?.avg || 0;
              const avgI2 = analysisData.phases.L2?.avg || 0;
              const avgI3 = analysisData.phases.L3?.avg || 0;
              const maxCurrent = Math.max(avgI1, avgI2, avgI3);
              const minCurrent = Math.min(avgI1, avgI2, avgI3);
              const imbalance = maxCurrent > 0 ? ((maxCurrent - minCurrent) / maxCurrent * 100) : 0;

              if (imbalance > 20) {
                return (
                  <div className="bg-orange-50 border-l-4 border-orange-500 p-4">
                    <h4 className="font-semibold text-orange-900 mb-2">Déséquilibre des phases</h4>
                    <p className="text-sm text-orange-800 mb-2">
                      Un déséquilibre de <strong>{imbalance.toFixed(1)}%</strong> a été constaté entre les phases.
                    </p>
                    <p className="text-sm text-orange-800">
                      Ce niveau de déséquilibre peut engendrer une charge supplémentaire sur le conducteur neutre et potentiellement réduire la durée de vie des équipements électriques. Une redistribution des charges pourrait être envisagée pour optimiser l'installation.
                    </p>
                  </div>
                );
              } else {
                return (
                  <div className="bg-green-50 border-l-4 border-green-500 p-4">
                    <h4 className="font-semibold text-green-900 mb-2">Installation conforme</h4>
                    <p className="text-sm text-green-800">
                      Aucun point d'attention particulier n'a été relevé sur la période analysée. L'installation fonctionne dans des conditions normales.
                    </p>
                  </div>
                );
              }
            })()}
          </div>

          {/* Recommandations */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6 print-avoid-break">
            <h3 className="text-xl font-semibold text-gray-900 mb-4 border-b-2 border-blue-600 pb-2">Recommandations</h3>

            {(() => {
              const avgI1 = analysisData.phases.L1?.avg || 0;
              const avgI2 = analysisData.phases.L2?.avg || 0;
              const avgI3 = analysisData.phases.L3?.avg || 0;
              const maxCurrent = Math.max(avgI1, avgI2, avgI3);
              const minCurrent = Math.min(avgI1, avgI2, avgI3);
              const imbalance = maxCurrent > 0 ? ((maxCurrent - minCurrent) / maxCurrent * 100) : 0;

              return (
                <div className="space-y-4">
                  {imbalance > 10 && (
                    <div className="bg-gray-50 p-4 rounded-lg border-l-4 border-blue-600">
                      <h4 className="font-semibold text-gray-900 mb-2">Rééquilibrage des charges</h4>
                      <p className="text-sm text-gray-700 mb-2">
                        Un déséquilibre de {imbalance.toFixed(1)}% a été constaté. Pour optimiser votre installation, nous suggérons de :
                      </p>
                      <ul className="list-disc list-inside text-sm text-gray-700 ml-4">
                        <li>Redistribuer les charges entre les phases de manière plus équilibrée</li>
                        <li>Vérifier le raccordement des équipements triphasés</li>
                        {imbalance > 20 && <li>Consulter un expert pour évaluer l'opportunité d'installer un équilibreur de phases</li>}
                      </ul>
                    </div>
                  )}

                  <div className="bg-gray-50 p-4 rounded-lg border-l-4 border-blue-600">
                    <h4 className="font-semibold text-gray-900 mb-2">Suivi et surveillance</h4>
                    <p className="text-sm text-gray-700 mb-2">
                      Pour une gestion optimale de vos consommations énergétiques, nous préconisons :
                    </p>
                    <ul className="list-disc list-inside text-sm text-gray-700 ml-4">
                      <li>Un suivi mensuel régulier des consommations</li>
                      <li>La mise en place d'un système de monitoring en temps réel</li>
                      <li>Une analyse tarifaire heures pleines/heures creuses pour optimiser les cycles de production</li>
                    </ul>
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="bg-gray-100 rounded-lg p-6 text-center text-sm text-gray-600 mb-6 print-avoid-break">
            <p className="font-semibold text-gray-900 mb-2">SERAM INDUSTRIE</p>
            <p className="mt-1">
              Ce rapport est basé sur {analysisData.measurements.length.toLocaleString()} mesures
              effectuées sur la période {formData.periodStart && formData.periodEnd
                ? `${formatInputToFrench(formData.periodStart)} - ${formatInputToFrench(formData.periodEnd)}`
                : previewData?.period || 'N/A'}
            </p>
          </div>

          <div className="flex space-x-4 no-print">
            <button
              onClick={() => setCurrentStep(2)}
              className="bg-gray-600 hover:bg-gray-700 text-white px-6 py-3 rounded-lg font-medium"
            >
              ← Retour
            </button>
            <button
              onClick={() => window.print()}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium flex-1 flex items-center justify-center space-x-2"
            >
              <Printer className="h-5 w-5" />
              <span>Imprimer / Générer PDF</span>
            </button>
            <button
              onClick={() => {
                setCurrentStep(1);
                setFile(null);
                setPreviewData(null);
              }}
              className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium"
            >
              Nouvelle analyse
            </button>
          </div>
        </div>
      )}

      {/* Section 4: Rapport complet harmoniques */}
      {currentStep === 4 && analysisType === 'harmonics' && (() => {
        const thdStats = calculateThdStats();
        return (
          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 no-print">
              <div className="flex space-x-4">
                <button
                  onClick={handlePrint}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium flex items-center justify-center space-x-2"
                >
                  <Printer className="h-5 w-5" />
                  <span>Imprimer / Générer PDF</span>
                </button>
                
                <button
                  onClick={() => {
                    setCurrentStep(1);
                    setFile(null);
                    setPreviewData(null);
                    setAnalysisData({ measurements: [], phases: {}, harmonics: {}, general: {} });
                  }}
                  className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium"
                >
                  Nouvelle analyse
                </button>
              </div>
            </div>

            <div className="bg-gradient-to-r from-blue-600 to-green-500 rounded-xl p-8 text-white text-center">
              <h1 className="text-4xl font-bold mb-2">SERAM INDUSTRIE</h1>
              <h2 className="text-2xl mb-2">RAPPORT D'ANALYSE ÉLECTRIQUE</h2>
              <p className="text-lg">Analyse de qualité d'énergie et harmoniques</p>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 print-section">
  <h2 className="text-2xl font-semibold text-gray-900 mb-4 border-b-2 border-blue-600 pb-2">
    Informations générales
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-gray-50 p-4 rounded-lg border-l-4 border-blue-600">
                  <p className="text-sm text-gray-600 font-semibold">Client</p>
                  <p className="text-lg text-gray-900">{analysisData.general.clientName}</p>
                </div>
                <div className="bg-gray-50 p-4 rounded-lg border-l-4 border-blue-600">
                  <p className="text-sm text-gray-600 font-semibold">Type d'installation</p>
                  <p className="text-lg text-gray-900">{analysisData.general.installationType}</p>
                </div>
                <div className="bg-gray-50 p-4 rounded-lg border-l-4 border-blue-600">
                  <p className="text-sm text-gray-600 font-semibold">Calibre disjoncteur</p>
                  <p className="text-lg text-gray-900">{analysisData.general.breakerRating} A</p>
                </div>
                <div className="bg-gray-50 p-4 rounded-lg border-l-4 border-blue-600">
                  <p className="text-sm text-gray-600 font-semibold">Emplacement</p>
                  <p className="text-lg text-gray-900">{analysisData.general.location}</p>
                </div>
                <div className="bg-gray-50 p-4 rounded-lg border-l-4 border-blue-600">
                  <p className="text-sm text-gray-600 font-semibold">Période d'analyse</p>
                  <p className="text-lg text-gray-900">{analysisData.general.period}</p>
                </div>
                <div className="bg-gray-50 p-4 rounded-lg border-l-4 border-blue-600">
                  <p className="text-sm text-gray-600 font-semibold">Nombre de mesures</p>
                  <p className="text-lg text-gray-900">{analysisData.general.measurementCount?.toLocaleString()}</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
  <h2 className="text-2xl font-semibold text-gray-900 mb-4 border-b-2 border-blue-600 pb-2">
    Synthèse exécutive
  </h2>
  
  <div className="bg-blue-50 border-2 border-blue-300 rounded-lg p-6 mb-6">
                <h3 className="text-xl font-semibold text-blue-900 mb-4">Résumé des mesures</h3>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-blue-600 text-white">
                      <tr>
                        <th className="px-4 py-3 text-left">Phase</th>
                        <th className="px-4 py-3 text-right">I Min (A)</th>
                        <th className="px-4 py-3 text-right">I Moy (A)</th>
                        <th className="px-4 py-3 text-right">I Max (A)</th>
                        <th className="px-4 py-3 text-right">V Moy (V)</th>
                        <th className="px-4 py-3 text-right">P Moy (kW)</th>
                        <th className="px-4 py-3 text-right">Taux util. (%)</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      {Object.keys(analysisData.phases).map((phase, idx) => {
                        const p = analysisData.phases[phase];
                        const utilization = (p.max / parseInt(analysisData.general.breakerRating) * 100);
                        const powerKw = (p.avgVoltage * p.avg / 1000);
                        const utilizationColor = utilization > 80 ? 'text-red-600' : 
                                               utilization > 60 ? 'text-orange-600' : 
                                               'text-green-600';
                        
                        return (
                          <tr key={phase} className={idx % 2 === 0 ? 'bg-gray-50' : 'bg-white'}>
                            <td className="px-4 py-3 font-semibold">{phase}</td>
                            <td className="px-4 py-3 text-right">{p.min.toFixed(2)}</td>
                            <td className="px-4 py-3 text-right">{p.avg.toFixed(2)}</td>
                            <td className="px-4 py-3 text-right">{p.max.toFixed(2)}</td>
                            <td className="px-4 py-3 text-right">{p.avgVoltage.toFixed(1)}</td>
                            <td className="px-4 py-3 text-right">{powerKw.toFixed(2)}</td>
                            <td className={`px-4 py-3 text-right font-bold ${utilizationColor}`}>
                              {utilization.toFixed(1)}%
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6 chart-section print-section">
  <h3 className="text-xl font-semibold text-gray-900 mb-4">
     Graphique des courants
                </h3>
                <div style={{ height: '400px' }}>
                  <canvas ref={reportCurrentCanvasRef}></canvas>
                </div>
              </div>

              <div className="bg-orange-50 border-2 border-orange-300 rounded-lg p-6 print-section">
  <h3 className="text-xl font-semibold text-orange-900 mb-4">
    Analyse des harmoniques (THD)
  </h3>

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                  <h4 className="font-semibold text-blue-900 mb-2">
                    IMPORTANT - Point de mesure et interprétation
                  </h4>
                  <p className="text-sm text-blue-800 mb-2">
                    Les mesures ont été effectuées <strong>au niveau de la charge</strong> et non au Point de Connexion Commun (PCC).
                  </p>
                  <ul className="list-disc list-inside text-sm text-blue-800 space-y-1">
                    <li><strong>THD Tension :</strong> Reflète la qualité de l'alimentation reçue par la charge</li>
                    <li><strong>THD Courant :</strong> Reflète les harmoniques générés par la charge elle-même</li>
                  </ul>
                </div>

                <h4 className="font-semibold text-gray-900 mb-3">THD des tensions (qualité de l'alimentation)</h4>
                <div className="overflow-x-auto mb-6">
                  <table className="w-full bg-white rounded-lg overflow-hidden">
                    <thead className="bg-blue-600 text-white">
                      <tr>
                        <th className="px-4 py-3 text-left">Phase</th>
                        <th className="px-4 py-3 text-right">THD Moyen (%)</th>
                        <th className="px-4 py-3 text-right">THD Max (%)</th>
                        <th className="px-4 py-3 text-right">Limite IEEE 519</th>
                        <th className="px-4 py-3 text-center">État</th>
                      </tr>
                    </thead>
                    <tbody>
                      {['L1', 'L2', 'L3'].map((phase, idx) => {
                        const stat = thdStats.voltage[phase];
                        const limit = 5;
                        const status = stat.max > limit ? 'Hors norme' : 'Conforme';
                        const statusColor = stat.max > limit ? 'text-red-600' : 'text-green-600';
                        
                        return (
                          <tr key={phase} className={idx % 2 === 0 ? 'bg-gray-50' : 'bg-white'}>
                            <td className="px-4 py-3 font-semibold">V{phase.replace('L', '')}</td>
                            <td className="px-4 py-3 text-right">{stat.avg.toFixed(2)}</td>
                            <td className={`px-4 py-3 text-right font-bold ${statusColor}`}>
                              {stat.max.toFixed(2)}
                            </td>
                            <td className="px-4 py-3 text-right">≤ {limit}%</td>
                            <td className={`px-4 py-3 text-center font-bold ${statusColor}`}>
                              {status}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <h4 className="font-semibold text-gray-900 mb-3">THD des courants (génération d'harmoniques)</h4>
                <div className="overflow-x-auto">
                  <table className="w-full bg-white rounded-lg overflow-hidden">
                    <thead className="bg-red-600 text-white">
                      <tr>
                        <th className="px-4 py-3 text-left">Phase</th>
                        <th className="px-4 py-3 text-right">THD Moyen (%)</th>
                        <th className="px-4 py-3 text-right">THD Max (%)</th>
                        <th className="px-4 py-3 text-right">Seuil vigilance</th>
                        <th className="px-4 py-3 text-center">État</th>
                      </tr>
                    </thead>
                    <tbody>
                      {['L1', 'L2', 'L3', 'N'].map((phase, idx) => {
                        const stat = thdStats.current[phase];
                        const status = stat.max > 50 ? 'CRITIQUE' : stat.max > 20 ? 'Élevé' : 'Normal';
                        const statusColor = stat.max > 50 ? 'text-red-600' : 
                                          stat.max > 20 ? 'text-orange-600' : 
                                          'text-green-600';
                        
                        return (
                          <tr key={phase} className={idx % 2 === 0 ? 'bg-gray-50' : 'bg-white'}>
                            <td className="px-4 py-3 font-semibold">
                              I{phase === 'N' ? 'Neutre' : phase.replace('L', '')}
                            </td>
                            <td className="px-4 py-3 text-right">{stat.avg.toFixed(2)}</td>
                            <td className={`px-4 py-3 text-right font-bold ${statusColor}`}>
                              {stat.max.toFixed(2)}
                            </td>
                            <td className="px-4 py-3 text-right">≤ 20%</td>
                            <td className={`px-4 py-3 text-center font-bold ${statusColor}`}>
                              {status}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 print-section page-break-before">
  <h2 className="text-2xl font-semibold text-gray-900 mb-4 border-b-2 border-blue-600 pb-2">
    Analyse détaillée des harmoniques
              </h2>
              
              <h3 className="text-xl font-semibold text-orange-600 mb-4">Interprétation des résultats</h3>
              
              <ThdInterpretation thdStats={thdStats} />
              
              <h3 className="text-xl font-semibold text-orange-600 mt-8 mb-4">
                Impact des harmoniques sur la charge
              </h3>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="font-semibold text-blue-900 mb-2">
                  Effets des harmoniques mesurés au niveau de la charge :
                </h4>
                <ul className="list-disc list-inside text-sm text-blue-800 space-y-1 ml-4">
                  <li><strong>Échauffement localisé :</strong> Les harmoniques augmentent les pertes par effet Joule</li>
                  <li><strong>Vieillissement des équipements :</strong> Stress thermique sur les composants</li>
                  <li><strong>Rendement de la charge :</strong> Réduction de l'efficacité énergétique</li>
                  <li><strong>Dimensionnement :</strong> Nécessité de prendre en compte ces harmoniques</li>
                  <li><strong>Note importante :</strong> Ces mesures reflètent les caractéristiques intrinsèques de la charge</li>
                </ul>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 print-section page-break-before">
  <h2 className="text-2xl font-semibold text-gray-900 mb-4 border-b-2 border-blue-600 pb-2">
    Recommandations
              </h2>
              <Recommendations thdStats={thdStats} />
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
  <h2 className="text-2xl font-semibold text-gray-900 mb-4 border-b-2 border-blue-600 pb-2">
    Graphiques d'analyse
  </h2>
  
  <div className="space-y-8">
    <div>
      <h3 className="text-xl font-semibold text-gray-900 mb-4">
        Graphique THD Tensions dans le temps
                  </h3>
                  <div style={{ height: '400px' }}>
                    <canvas ref={reportThdVoltageCanvasRef}></canvas>
                  </div>
                </div>

                <div className="chart-section print-section">
  <h3 className="text-xl font-semibold text-gray-900 mb-4">
    Graphique THD Courants dans le temps
                  </h3>
                  <div style={{ height: '400px' }}>
                    <canvas ref={reportThdCurrentCanvasRef}></canvas>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-gray-100 rounded-lg p-6 text-center text-sm text-gray-600">
              <p className="font-semibold text-gray-900 mb-2">SERAM INDUSTRIE</p>
              
              <p className="mt-1">
                Ce rapport est basé sur {analysisData.general.measurementCount?.toLocaleString()} mesures 
                effectuées sur la période {analysisData.general.period}
              </p>
            </div>
          </div>
        );
      })()}
    </div>
  );
};


  // Rendu de la page actuelle
const renderCurrentPage = () => {
  switch (currentPage) {
    case 'home': return <HomePage />;
    case 'employees': return <EmployeeManagement />;
    case 'bi-management': return <BIManagementPage user={currentUser} />;
    case 'planning': return <PlanningModule />;
    case 'projects': return <ProjectTrackingModule />;
    case 'pointage': return <PointageModule />;
    case 'open-tickets': return <OpenTicketsModule />;
    case 'validation': return <ValidationModule />;
    case 'reports': return <ReportsModule />;
    case 'electrical-analyzer': return <ElectricalAnalyzer user={currentUser} />;
    case 'pdf-cleaner': return <PDFCleanerModule />;
    case 'settings': return <NotImplementedPage title="Paramètres" />;
    default: return <HomePage />;
  }
};

   return (
    <div className={`min-h-screen ${darkMode ? 'bg-gray-900' : 'bg-gray-50'}`}>
      {/* Modal des paramètres */}
      <SettingsModal />

      {/* Navbar unifiée */}
      <nav className={`${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} shadow-sm border-b`}>
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              {currentPage !== 'home' && (
                <button
                  onClick={() => setCurrentPage('home')}
                  className="flex items-center space-x-2 text-blue-600 hover:text-blue-800 transition-colors mr-4"
                >
                  <ArrowRight className="h-4 w-4 rotate-180" />
                  <span>Retour</span>
                </button>
              )}
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">S</span>
              </div>
              <span className={`text-xl font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>SERAM Dashboard</span>
            </div>

            <div className="flex items-center space-x-4">
              <div className={`text-sm ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                <span className="font-medium">{currentUser?.name || 'Utilisateur'}</span>
                <span className={`ml-2 ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>
                  ({currentUser?.role === 'admin' ? 'Administrateur' :
                    currentUser?.role === 'manager' ? 'Manager' : 'Employé'})
                </span>
              </div>
              <button
                onClick={() => setShowSettings(true)}
                className={`p-2 rounded-lg transition-colors ${
                  darkMode
                    ? 'hover:bg-gray-700 text-gray-400 hover:text-gray-200'
                    : 'hover:bg-gray-100 text-gray-500 hover:text-gray-700'
                }`}
                title="Paramètres"
              >
                <Settings className="h-5 w-5" />
              </button>
              <button
                onClick={handleLogout}
                className="text-sm bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg transition-colors"
              >
                Déconnexion
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-6">
        {hasPermission(currentPage) ? (
          renderCurrentPage()
        ) : (
          <div className="bg-red-50 border border-red-200 rounded-lg p-8 text-center">
            <div className="text-red-600 mb-4">
              <svg className="w-12 h-12 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <h3 className="text-lg font-semibold mb-2">Accès refusé</h3>
              <p>Vous n'avez pas les permissions nécessaires pour accéder à cette section.</p>
            </div>
            <button
              onClick={() => setCurrentPage('home')}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
            >
              Retour à l'accueila
            </button>
          </div>
        )}
      </main>
    </div>
  );
};

export default Dashboard;