/*
 * Report Analyzer Module
 * Analyzes medical reports and extracts key information
 */

const fs = require('fs');
const path = require('path');

// Medical terminology dictionary
const medicalTerms = {
    // Lab values
    'hemoglobin': { term: 'Hemoglobin', explanation: 'A protein in red blood cells that carries oxygen throughout your body. Normal levels are typically 12-16 g/dL for women and 14-18 g/dL for men.' },
    'hematocrit': { term: 'Hematocrit', explanation: 'The percentage of your blood that is made up of red blood cells. Normal range is usually 36-48% for women and 42-52% for men.' },
    'wbc': { term: 'White Blood Cell Count (WBC)', explanation: 'The number of white blood cells in your blood. These cells help fight infections. Normal range is typically 4,000-11,000 cells per microliter.' },
    'rbc': { term: 'Red Blood Cell Count (RBC)', explanation: 'The number of red blood cells in your blood. Normal range is typically 4.5-5.5 million cells per microliter for women and 4.7-6.1 million for men.' },
    'platelets': { term: 'Platelets', explanation: 'Small cell fragments that help your blood clot. Normal range is typically 150,000-450,000 per microliter.' },
    'glucose': { term: 'Glucose', explanation: 'Blood sugar level. Normal fasting glucose is typically 70-100 mg/dL. Higher levels may indicate diabetes or prediabetes.' },
    'cholesterol': { term: 'Cholesterol', explanation: 'A waxy substance in your blood. Total cholesterol should be below 200 mg/dL. High levels can increase heart disease risk.' },
    'ldl': { term: 'LDL Cholesterol', explanation: 'Often called "bad cholesterol" because high levels can lead to plaque buildup in arteries. Optimal level is below 100 mg/dL.' },
    'hdl': { term: 'HDL Cholesterol', explanation: 'Often called "good cholesterol" because it helps remove other forms of cholesterol from your bloodstream. Higher is better, ideally above 60 mg/dL.' },
    'triglycerides': { term: 'Triglycerides', explanation: 'A type of fat in your blood. Normal levels are below 150 mg/dL. High levels can increase heart disease risk.' },
    'creatinine': { term: 'Creatinine', explanation: 'A waste product from muscle metabolism. Normal levels are 0.6-1.2 mg/dL. High levels may indicate kidney problems.' },
    'bun': { term: 'BUN (Blood Urea Nitrogen)', explanation: 'A measure of kidney function. Normal range is 7-20 mg/dL. High levels may indicate kidney disease.' },
    'alt': { term: 'ALT (Alanine Aminotransferase)', explanation: 'A liver enzyme. Normal levels are typically 7-56 units per liter. High levels may indicate liver damage.' },
    'ast': { term: 'AST (Aspartate Aminotransferase)', explanation: 'A liver enzyme. Normal levels are typically 10-40 units per liter. High levels may indicate liver problems.' },
    'tsh': { term: 'TSH (Thyroid Stimulating Hormone)', explanation: 'A hormone that controls thyroid function. Normal range is typically 0.4-4.0 mIU/L. Abnormal levels may indicate thyroid problems.' },
    
    // Conditions
    'diabetes': { term: 'Diabetes', explanation: 'A condition where your body has trouble regulating blood sugar. Type 2 diabetes is more common and can often be managed with diet, exercise, and medication.' },
    'hypertension': { term: 'Hypertension', explanation: 'High blood pressure, typically defined as readings consistently above 130/80 mmHg. Can be managed with lifestyle changes and medication.' },
    'anemia': { term: 'Anemia', explanation: 'A condition where you have fewer red blood cells or less hemoglobin than normal, which can cause fatigue and weakness.' },
    'infection': { term: 'Infection', explanation: 'The invasion and multiplication of harmful microorganisms in your body. Treatment depends on the type of infection.' },
    
    // Medications
    'antibiotic': { term: 'Antibiotic', explanation: 'Medications used to treat bacterial infections. It\'s important to complete the full course even if you feel better.' },
    'antihypertensive': { term: 'Antihypertensive', explanation: 'Medications used to lower high blood pressure. Common types include ACE inhibitors, beta-blockers, and diuretics.' },
    'statin': { term: 'Statin', explanation: 'Medications used to lower cholesterol levels and reduce the risk of heart disease.' },
    'analgesic': { term: 'Analgesic', explanation: 'Pain-relieving medications. Can be over-the-counter (like ibuprofen) or prescription strength.' },
};

// Common medical abbreviations
const medicalAbbreviations = {
    'cbc': 'Complete Blood Count',
    'cmp': 'Comprehensive Metabolic Panel',
    'bmp': 'Basic Metabolic Panel',
    'lipid panel': 'Lipid Panel',
    'lft': 'Liver Function Test',
    'kft': 'Kidney Function Test',
    'ecg': 'Electrocardiogram',
    'ekg': 'Electrocardiogram',
    'mri': 'Magnetic Resonance Imaging',
    'ct': 'Computed Tomography',
    'x-ray': 'X-Ray',
    'bp': 'Blood Pressure',
    'hr': 'Heart Rate',
    'temp': 'Temperature',
    'spo2': 'Blood Oxygen Saturation',
};

// Medication database with alternatives
const medicationDatabase = {
    // Antibiotics
    'amoxicillin': { 
        name: 'Amoxicillin', 
        type: 'Antibiotic',
        alternatives: ['Amoxicillin-Clavulanate', 'Azithromycin', 'Cephalexin', 'Ciprofloxacin'],
        commonDosage: '250-500mg',
        instructions: 'Take with or without food, usually 2-3 times daily. Complete the full course even if you feel better.'
    },
    'azithromycin': { 
        name: 'Azithromycin', 
        type: 'Antibiotic',
        alternatives: ['Amoxicillin', 'Clarithromycin', 'Doxycycline'],
        commonDosage: '250-500mg',
        instructions: 'Take once daily, with or without food. Complete the full course as prescribed.'
    },
    'ciprofloxacin': { 
        name: 'Ciprofloxacin', 
        type: 'Antibiotic',
        alternatives: ['Levofloxacin', 'Moxifloxacin', 'Amoxicillin-Clavulanate'],
        commonDosage: '250-750mg',
        instructions: 'Take with plenty of water, usually twice daily. Avoid dairy products and antacids 2 hours before or after taking.'
    },
    
    // Blood Pressure Medications
    'lisinopril': { 
        name: 'Lisinopril', 
        type: 'ACE Inhibitor',
        alternatives: ['Enalapril', 'Ramipril', 'Losartan', 'Amlodipine'],
        commonDosage: '5-40mg',
        instructions: 'Take once daily, with or without food. May cause dry cough. Monitor blood pressure regularly.'
    },
    'amlodipine': { 
        name: 'Amlodipine', 
        type: 'Calcium Channel Blocker',
        alternatives: ['Nifedipine', 'Diltiazem', 'Verapamil', 'Lisinopril'],
        commonDosage: '2.5-10mg',
        instructions: 'Take once daily, with or without food. May cause ankle swelling. Take at the same time each day.'
    },
    'metoprolol': { 
        name: 'Metoprolol', 
        type: 'Beta Blocker',
        alternatives: ['Atenolol', 'Propranolol', 'Carvedilol', 'Bisoprolol'],
        commonDosage: '25-200mg',
        instructions: 'Take with food to reduce stomach upset. Do not stop suddenly - taper off gradually. Monitor heart rate.'
    },
    
    // Cholesterol Medications
    'atorvastatin': { 
        name: 'Atorvastatin', 
        type: 'Statin',
        alternatives: ['Simvastatin', 'Rosuvastatin', 'Pravastatin', 'Lovastatin'],
        commonDosage: '10-80mg',
        instructions: 'Take once daily, usually in the evening. May take with or without food. Avoid grapefruit juice.'
    },
    'simvastatin': { 
        name: 'Simvastatin', 
        type: 'Statin',
        alternatives: ['Atorvastatin', 'Rosuvastatin', 'Pravastatin'],
        commonDosage: '10-40mg',
        instructions: 'Take once daily in the evening, with or without food. Avoid grapefruit juice.'
    },
    
    // Diabetes Medications
    'metformin': { 
        name: 'Metformin', 
        type: 'Diabetes Medication',
        alternatives: ['Glipizide', 'Glibenclamide', 'Pioglitazone', 'Sitagliptin'],
        commonDosage: '500-2000mg',
        instructions: 'Take with meals to reduce stomach upset. Start with lower dose and increase gradually. Stay well hydrated.'
    },
    'glipizide': { 
        name: 'Glipizide', 
        type: 'Sulfonylurea',
        alternatives: ['Glibenclamide', 'Gliclazide', 'Metformin', 'Sitagliptin'],
        commonDosage: '2.5-20mg',
        instructions: 'Take 30 minutes before meals, usually once or twice daily. Monitor blood sugar levels. May cause low blood sugar.'
    },
    
    // Pain Medications
    'ibuprofen': { 
        name: 'Ibuprofen', 
        type: 'NSAID',
        alternatives: ['Naproxen', 'Diclofenac', 'Acetaminophen', 'Aspirin'],
        commonDosage: '200-800mg',
        instructions: 'Take with food or milk to reduce stomach irritation. Do not exceed recommended dose. Avoid if you have stomach ulcers.'
    },
    'paracetamol': { 
        name: 'Paracetamol (Acetaminophen)', 
        type: 'Pain Reliever',
        alternatives: ['Ibuprofen', 'Naproxen', 'Aspirin'],
        commonDosage: '500-1000mg',
        instructions: 'Take every 4-6 hours as needed. Do not exceed 4g per day. Take with water.'
    },
    'acetaminophen': { 
        name: 'Acetaminophen (Paracetamol)', 
        type: 'Pain Reliever',
        alternatives: ['Ibuprofen', 'Naproxen', 'Aspirin'],
        commonDosage: '500-1000mg',
        instructions: 'Take every 4-6 hours as needed. Do not exceed 4g per day. Take with water.'
    },
    
    // Antacids
    'omeprazole': { 
        name: 'Omeprazole', 
        type: 'Proton Pump Inhibitor',
        alternatives: ['Pantoprazole', 'Lansoprazole', 'Esomeprazole', 'Ranitidine'],
        commonDosage: '20-40mg',
        instructions: 'Take 30-60 minutes before breakfast on an empty stomach. Do not crush or chew the capsule.'
    },
    
    // Antihistamines
    'cetirizine': { 
        name: 'Cetirizine', 
        type: 'Antihistamine',
        alternatives: ['Loratadine', 'Fexofenadine', 'Diphenhydramine', 'Chlorpheniramine'],
        commonDosage: '10mg',
        instructions: 'Take once daily, with or without food. May cause drowsiness in some people.'
    },
    'loratadine': { 
        name: 'Loratadine', 
        type: 'Antihistamine',
        alternatives: ['Cetirizine', 'Fexofenadine', 'Desloratadine'],
        commonDosage: '10mg',
        instructions: 'Take once daily, with or without food. Usually non-drowsy.'
    }
};

// Condition-based medication suggestions
const conditionMedications = {
    'hypertension': ['Lisinopril', 'Amlodipine', 'Metoprolol', 'Hydrochlorothiazide'],
    'high blood pressure': ['Lisinopril', 'Amlodipine', 'Metoprolol', 'Hydrochlorothiazide'],
    'diabetes': ['Metformin', 'Glipizide', 'Glibenclamide', 'Insulin'],
    'high cholesterol': ['Atorvastatin', 'Simvastatin', 'Rosuvastatin'],
    'cholesterol': ['Atorvastatin', 'Simvastatin', 'Rosuvastatin'],
    'infection': ['Amoxicillin', 'Azithromycin', 'Ciprofloxacin', 'Cephalexin'],
    'bacterial infection': ['Amoxicillin', 'Azithromycin', 'Ciprofloxacin'],
    'pain': ['Ibuprofen', 'Paracetamol', 'Acetaminophen', 'Naproxen'],
    'fever': ['Paracetamol', 'Acetaminophen', 'Ibuprofen'],
    'acid reflux': ['Omeprazole', 'Pantoprazole', 'Lansoprazole', 'Ranitidine'],
    'allergy': ['Cetirizine', 'Loratadine', 'Fexofenadine'],
    'anemia': ['Iron supplements', 'Folic acid', 'Vitamin B12'],
    'anxiety': ['Alprazolam', 'Diazepam', 'Sertraline', 'Escitalopram'],
    'depression': ['Sertraline', 'Fluoxetine', 'Escitalopram', 'Citalopram']
};

class ReportAnalyzer {
    constructor() {
        this.reportsDir = path.join(__dirname, 'reports');
        this.ensureReportsDirectory();
    }

    ensureReportsDirectory() {
        if (!fs.existsSync(this.reportsDir)) {
            fs.mkdirSync(this.reportsDir, { recursive: true });
        }
    }

    /**
     * Analyze a medical report text
     */
    analyzeReport(text, filename) {
        const lowerText = text.toLowerCase();
        
        // Extract diagnosis/problem
        const diagnosis = this.extractDiagnosis(text, lowerText);
        
        // Extract medications with instructions
        const medications = this.extractMedications(text, lowerText);
        
        // Extract key findings
        const findings = this.extractFindings(text, lowerText);
        
        // Generate easy-to-understand summary
        const summary = this.generateEasySummary(text, findings, diagnosis, medications);
        
        // Extract and explain medical terms
        const terms = this.extractMedicalTerms(text, lowerText);
        
        // Generate medication instructions
        const medicationInstructions = this.generateMedicationInstructions(medications);
        
        // Generate alternative medication suggestions
        const alternativeMedications = this.suggestAlternativeMedications(diagnosis, medications);
        
        // Generate recommendations
        const recommendations = this.generateRecommendations(findings, terms, diagnosis, medications);
        
        return {
            summary,
            findings,
            recommendations,
            terms,
            diagnosis: diagnosis || 'No specific diagnosis mentioned in the report.',
            medications: medications.length > 0 ? medications : null,
            medicationInstructions,
            alternativeMedications,
            originalText: text.substring(0, 500) + '...', // Store first 500 chars
            filename
        };
    }

    /**
     * Extract key findings from the report
     */
    extractFindings(text, lowerText) {
        const findings = [];
        const seenFindings = new Set();
        
        // Extract lab values with their actual numbers - more specific pattern
        const labValuePatterns = [
            /(hemoglobin|hgb|hb)\s*:?\s*([0-9.]+)\s*(g\/dl|g\/dL|gm\/dl)?/gi,
            /(glucose|blood sugar|bs)\s*:?\s*([0-9.]+)\s*(mg\/dl|mg\/dL|mmol\/l)?/gi,
            /(cholesterol|total cholesterol)\s*:?\s*([0-9.]+)\s*(mg\/dl|mg\/dL)?/gi,
            /(ldl|ldl cholesterol)\s*:?\s*([0-9.]+)\s*(mg\/dl|mg\/dL)?/gi,
            /(hdl|hdl cholesterol)\s*:?\s*([0-9.]+)\s*(mg\/dl|mg\/dL)?/gi,
            /(triglycerides|trig)\s*:?\s*([0-9.]+)\s*(mg\/dl|mg\/dL)?/gi,
            /(wbc|white blood cell|white blood count)\s*:?\s*([0-9,]+)\s*(cells|per|μl|ul)?/gi,
            /(rbc|red blood cell|red blood count)\s*:?\s*([0-9.]+)\s*(million|m\/μl)?/gi,
            /(platelets|plt)\s*:?\s*([0-9,]+)\s*(per|μl|ul)?/gi,
            /(creatinine|creat)\s*:?\s*([0-9.]+)\s*(mg\/dl|mg\/dL)?/gi,
            /(bun|blood urea nitrogen)\s*:?\s*([0-9.]+)\s*(mg\/dl|mg\/dL)?/gi,
            /(alt|alanine aminotransferase)\s*:?\s*([0-9.]+)\s*(units|u\/l)?/gi,
            /(ast|aspartate aminotransferase)\s*:?\s*([0-9.]+)\s*(units|u\/l)?/gi,
            /(tsh|thyroid stimulating hormone)\s*:?\s*([0-9.]+)\s*(miu\/l|mIU\/L)?/gi,
        ];
        
        labValuePatterns.forEach(pattern => {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                const testName = match[1].trim();
                const value = match[2];
                const unit = match[3] || '';
                const finding = `${testName}: ${value} ${unit}`.trim();
                if (!seenFindings.has(finding.toLowerCase())) {
                    findings.push(finding);
                    seenFindings.add(finding.toLowerCase());
                }
            }
        });
        
        // Extract generic lab results (test name: value format)
        const genericLabPattern = /([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\s*:?\s*([0-9.,]+)\s*(mg\/dl|g\/dl|units|%|mmol\/l|μl|ul|per|million)?/g;
        const genericMatches = text.matchAll(genericLabPattern);
        for (const match of genericMatches) {
            const testName = match[1].trim();
            const value = match[2];
            const unit = match[3] || '';
            if (testName.length > 3 && testName.length < 40 && !testName.match(/^(Date|Patient|Doctor|Name|Age|Gender|Test|Result)$/i)) {
                const finding = `${testName}: ${value} ${unit}`.trim();
                if (!seenFindings.has(finding.toLowerCase())) {
                    findings.push(finding);
                    seenFindings.add(finding.toLowerCase());
                }
            }
        }
        
        // Extract diagnoses and conditions mentioned
        const diagnosisPatterns = [
            /(diagnosis|diagnosed|condition|finding):\s*([^\.\n]+)/gi,
            /(positive|negative|normal|abnormal|elevated|decreased|high|low)\s+([a-z\s]+)/gi,
        ];
        
        diagnosisPatterns.forEach(pattern => {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                const finding = match[0].trim();
                if (finding.length > 10 && finding.length < 100 && !seenFindings.has(finding.toLowerCase())) {
                    findings.push(finding);
                    seenFindings.add(finding.toLowerCase());
                }
            }
        });
        
        // Extract specific medical terms with context
        Object.keys(medicalTerms).forEach(term => {
            if (lowerText.includes(term) && term.length > 4) {
                const regex = new RegExp(`([^.]{0,50}${term}[^.]{0,50})`, 'gi');
                const matches = text.matchAll(regex);
                for (const match of matches) {
                    const context = match[1].trim();
                    if (context.length > 20 && !seenFindings.has(context.toLowerCase())) {
                        findings.push(context);
                        seenFindings.add(context.toLowerCase());
                        break; // Only add one context per term
                    }
                }
            }
        });
        
        // Extract key sentences that might contain important info
        const sentences = text.split(/[.!?]\s+/).filter(s => s.length > 20 && s.length < 200);
        const importantKeywords = ['abnormal', 'elevated', 'decreased', 'positive', 'negative', 'normal', 'high', 'low', 'significant', 'notable'];
        sentences.forEach(sentence => {
            const lowerSentence = sentence.toLowerCase();
            if (importantKeywords.some(keyword => lowerSentence.includes(keyword))) {
                const trimmed = sentence.trim();
                if (!seenFindings.has(trimmed.toLowerCase()) && findings.length < 20) {
                    findings.push(trimmed);
                    seenFindings.add(trimmed.toLowerCase());
                }
            }
        });
        
        // If no specific findings, extract first few meaningful lines with actual content
        if (findings.length === 0) {
            const lines = text.split('\n').filter(line => {
                const trimmed = line.trim();
                return trimmed.length > 10 && trimmed.length < 150 && 
                       !trimmed.match(/^(Date|Patient|Doctor|Name|Age|Gender|Test|Result|Page|\d+)$/i) &&
                       !trimmed.match(/^[^a-zA-Z]*$/); // Exclude lines with no letters
            });
            
            // Take lines that have actual medical content
            const meaningfulLines = lines.filter(line => {
                const lower = line.toLowerCase();
                const hasMedicalContent = /(?:test|result|value|level|diagnosis|medication|prescription|finding|normal|abnormal|high|low|mg|dl|units?)/i.test(line);
                return hasMedicalContent || line.length > 20;
            });
            
            findings.push(...meaningfulLines.slice(0, 5));
        }
        
        // Remove duplicates and limit
        const uniqueFindings = [];
        const seenText = new Set();
        
        findings.forEach(finding => {
            const normalized = finding.toLowerCase().trim();
            if (!seenText.has(normalized) && finding.trim().length > 5) {
                uniqueFindings.push(finding);
                seenText.add(normalized);
            }
        });
        
        // Format and return
        if (uniqueFindings.length > 0) {
            return uniqueFindings.slice(0, 15).map(f => {
                const trimmed = f.trim();
                return trimmed.startsWith('•') ? trimmed : `• ${trimmed}`;
            }).join('\n');
        }
        
        return '• Report reviewed. Please consult with your healthcare provider for detailed interpretation.';
    }

    /**
     * Extract diagnosis/problem from the report
     */
    extractDiagnosis(text, lowerText) {
        const diagnoses = [];
        const seenDiagnoses = new Set();
        
        // More comprehensive patterns for diagnosis extraction
        const diagnosisPatterns = [
            // Direct diagnosis statements
            /(?:diagnosis|diagnosed|diagnostic|condition|problem|disease|disorder|illness):\s*([^\.\n]{5,120})/gi,
            /(?:diagnosis is|diagnosed with|diagnosis of|suffering from|has|presenting with|showing signs of|found to have)\s+([^\.\n]{5,100})/gi,
            /(?:findings?|result|conclusion|assessment):\s*([^\.\n]{10,120})/gi,
            // Clinical impression
            /(?:clinical impression|impression|assessment):\s*([^\.\n]{5,120})/gi,
            // Problem list
            /(?:problem|chief complaint|complaint):\s*([^\.\n]{5,100})/gi,
        ];
        
        diagnosisPatterns.forEach(pattern => {
            try {
                const matches = Array.from(text.matchAll(pattern));
                for (const match of matches) {
                    if (match[1]) {
                        const diagnosis = match[1].trim();
                        // Clean up the diagnosis text
                        const cleaned = diagnosis.replace(/^(is|are|was|were|has|have)\s+/i, '').trim();
                        
                        if (cleaned.length > 5 && cleaned.length < 150 && !seenDiagnoses.has(cleaned.toLowerCase())) {
                            // Exclude generic phrases
                            const excluded = ['normal', 'within normal limits', 'no significant', 'unremarkable', 
                                            'routine', 'standard', 'general'];
                            const isExcluded = excluded.some(term => cleaned.toLowerCase().includes(term));
                            
                            if (!isExcluded) {
                                diagnoses.push(cleaned);
                                seenDiagnoses.add(cleaned.toLowerCase());
                            }
                        }
                    }
                }
            } catch (e) {
                // Skip invalid patterns
            }
        });
        
        // Check for common conditions mentioned with better context extraction
        const commonConditions = ['hypertension', 'diabetes', 'infection', 'bacterial infection', 'viral infection',
                                 'anemia', 'pneumonia', 'bronchitis', 'asthma', 'arthritis', 'gastritis', 
                                 'ulcer', 'migraine', 'sinusitis', 'allergy', 'fever', 'cough', 'cold',
                                 'flu', 'influenza', 'bronchitis', 'pneumonia', 'urinary tract infection',
                                 'uti', 'kidney', 'liver', 'heart', 'lung', 'stomach'];
        
        commonConditions.forEach(condition => {
            if (lowerText.includes(condition) && !seenDiagnoses.has(condition)) {
                // Get better context around the condition
                const regex = new RegExp(`([^.]{0,40}${condition}[^.]{0,40})`, 'gi');
                const matches = text.matchAll(regex);
                for (const match of matches) {
                    const context = match[1].trim();
                    if (context.length > 15 && context.length < 120) {
                        // Check if it's actually a diagnosis (not just a mention)
                        const contextLower = context.toLowerCase();
                        const isDiagnosis = contextLower.includes('diagnosis') || 
                                          contextLower.includes('diagnosed') ||
                                          contextLower.includes('suffering') ||
                                          contextLower.includes('has') ||
                                          contextLower.includes('presenting');
                        
                        if (isDiagnosis || context.length > 30) {
                            diagnoses.push(context);
                            seenDiagnoses.add(condition);
                            break; // Only add one context per condition
                        }
                    }
                }
            }
        });
        
        // If we found diagnoses, return them; otherwise try to extract from key sentences
        if (diagnoses.length === 0) {
            // Look for sentences that might contain diagnosis information
            const sentences = text.split(/[.!?]\s+/).filter(s => s.length > 20 && s.length < 200);
            const diagnosisKeywords = ['diagnosis', 'diagnosed', 'condition', 'disease', 'problem', 'finding', 'result'];
            
            for (const sentence of sentences) {
                const lowerSentence = sentence.toLowerCase();
                if (diagnosisKeywords.some(keyword => lowerSentence.includes(keyword))) {
                    const trimmed = sentence.trim();
                    if (trimmed.length > 15 && trimmed.length < 150) {
                        diagnoses.push(trimmed);
                        break; // Only take the first relevant sentence
                    }
                }
            }
        }
        
        return diagnoses.length > 0 ? diagnoses.slice(0, 3).join('. ') : null;
    }

    /**
     * Extract medications from the report
     */
    extractMedications(text, lowerText) {
        const medications = [];
        const seenMeds = new Set();
        
        // More flexible patterns for medication extraction
        const medicationPatterns = [
            // Pattern: Medication Name followed by dosage (various formats)
            /([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)*)\s*[:\-]?\s*([0-9.]+)\s*(mg|g|ml|tablet|tab|capsule|cap|pills?)\s*(?:[,\-]?\s*(?:take|twice|once|daily|per day|after|before|with|every))?[^\.\n]{0,150}/gi,
            // Pattern: Medication Name (dosage in parentheses)
            /([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)*)\s*\(([0-9.]+)\s*(mg|g|ml|tablet|tab|cap)\)/gi,
            // Pattern: Take/Prescribed X of Medication
            /(?:take|taking|prescribed|prescription|medicine|medication|drug)\s+(?:[0-9.]+)?\s*(?:tablet|tab|capsule|cap|pill|mg|g|ml)?\s*(?:of\s+)?([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)*)\s*([0-9.]+)?\s*(mg|g|ml|tablet|tab|cap)?/gi,
            // Pattern: Medication name with numbers (dosage)
            /([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)*)\s+([0-9.]+)\s*(mg|g|ml|tablet|tab|cap|times?)\s*(?:daily|per day|twice|once|three times|after|before|with|every|a day)/gi,
            // Pattern: Simple medication name with dosage on next line or separated
            /([A-Z][a-zA-Z]{3,}(?:\s+[A-Z][a-zA-Z]+)*)\s+([0-9.]+)\s*(mg|g|ml)/gi,
        ];
        
        medicationPatterns.forEach(pattern => {
            try {
                const matches = Array.from(text.matchAll(pattern));
                for (const match of matches) {
                    let medName = '';
                    let dosage = '';
                    let unit = '';
                    let instructions = '';
                    
                    // Extract medication name (usually first capture group)
                    if (match[1] && match[1].trim().length > 2) {
                        medName = match[1].trim();
                    }
                    
                    // Extract dosage (usually second capture group)
                    if (match[2] && !isNaN(parseFloat(match[2]))) {
                        dosage = match[2].trim();
                    }
                    
                    // Extract unit (usually third capture group)
                    if (match[3]) {
                        unit = match[3].trim();
                    }
                    
                    // Get full match for instructions
                    if (match[0]) {
                        const fullMatch = match[0];
                        // Try to extract timing instructions
                        if (fullMatch.toLowerCase().includes('once') || fullMatch.toLowerCase().includes('daily')) {
                            instructions = 'Take once daily';
                        } else if (fullMatch.toLowerCase().includes('twice')) {
                            instructions = 'Take twice daily';
                        } else if (fullMatch.toLowerCase().includes('three times') || fullMatch.toLowerCase().includes('thrice')) {
                            instructions = 'Take three times daily';
                        } else if (fullMatch.toLowerCase().includes('after meal') || fullMatch.toLowerCase().includes('with food')) {
                            instructions = 'Take with or after meals';
                        } else if (fullMatch.toLowerCase().includes('before meal') || fullMatch.toLowerCase().includes('empty stomach')) {
                            instructions = 'Take before meals on empty stomach';
                        }
                    }
                    
                    // Validate medication name (exclude common false positives)
                    const excludedWords = ['patient', 'doctor', 'hospital', 'clinic', 'test', 'result', 'report', 
                                         'date', 'name', 'age', 'gender', 'blood', 'pressure', 'temperature',
                                         'diagnosis', 'condition', 'treatment', 'prescription'];
                    const isExcluded = excludedWords.some(word => medName.toLowerCase().includes(word));
                    
                    if (medName && medName.length > 2 && medName.length < 50 && !isExcluded && !seenMeds.has(medName.toLowerCase())) {
                        // Check if it's a known medication
                        const knownMed = Object.keys(medicationDatabase).find(key => 
                            medName.toLowerCase().includes(key) || key.includes(medName.toLowerCase())
                        );
                        
                        const finalDosage = dosage && unit ? `${dosage} ${unit}` : (dosage ? `${dosage}` : 'As prescribed');
                        
                        medications.push({
                            name: medName,
                            dosage: finalDosage,
                            instructions: instructions || (knownMed ? knownMed.instructions : 'Follow doctor\'s instructions'),
                            knownMed: knownMed ? medicationDatabase[knownMed] : null
                        });
                        seenMeds.add(medName.toLowerCase());
                    }
                }
            } catch (e) {
                // Skip invalid patterns
                console.error('Error in medication pattern:', e);
            }
        });
        
        // Also check for medications mentioned in medication database (more flexible matching)
        Object.keys(medicationDatabase).forEach(medKey => {
            // Use word boundary matching to avoid partial matches
            const medRegex = new RegExp(`\\b${medKey}\\b`, 'i');
            if (medRegex.test(text) && !seenMeds.has(medKey)) {
                const medInfo = medicationDatabase[medKey];
                // Try to extract dosage from context
                const context = this.getContext(text, medKey, 150);
                let extractedDosage = medInfo.commonDosage;
                let extractedInstructions = medInfo.instructions;
                
                if (context) {
                    // Try to find dosage near the medication name
                    const dosageMatch = context.match(/([0-9.]+)\s*(mg|g|ml|tablet|tab|cap|pills?)/i);
                    if (dosageMatch) {
                        extractedDosage = `${dosageMatch[1]} ${dosageMatch[2]}`;
                    }
                    
                    // Try to extract instructions
                    if (context.toLowerCase().includes('once') || context.toLowerCase().includes('daily')) {
                        extractedInstructions = 'Take once daily, ' + medInfo.instructions;
                    } else if (context.toLowerCase().includes('twice')) {
                        extractedInstructions = 'Take twice daily, ' + medInfo.instructions;
                    }
                }
                
                medications.push({
                    name: medInfo.name,
                    dosage: extractedDosage,
                    instructions: extractedInstructions,
                    knownMed: medInfo
                });
                seenMeds.add(medKey);
            }
        });
        
        return medications;
    }

    /**
     * Generate easy-to-understand summary
     */
    generateEasySummary(text, findings, diagnosis, medications) {
        let summary = '';
        
        // Extract unique content from the report for summary
        const firstFewLines = text.split('\n').filter(line => line.trim().length > 10).slice(0, 3).join(' ').substring(0, 200);
        const reportType = this.detectReportType(text);
        
        // Start with diagnosis if available (make it unique to this report)
        if (diagnosis) {
            summary += `📋 **What's the Problem?**\n\n`;
            summary += `Based on your report, the doctor has identified: **${diagnosis}**\n\n`;
        } else {
            summary += `📋 **Report Overview**\n\n`;
            if (reportType !== 'general') {
                summary += `This is a ${reportType} that has been analyzed. `;
            }
            // Include a snippet from the actual report to make it unique
            if (firstFewLines && firstFewLines.length > 20) {
                summary += `Key information from your report: ${firstFewLines}...\n\n`;
            } else {
                summary += `This medical report has been analyzed to help you understand your health information.\n\n`;
            }
        }
        
        // Add medications if available (make it specific to this report)
        if (medications && medications.length > 0) {
            summary += `💊 **Medications Prescribed**\n\n`;
            summary += `Your doctor has prescribed ${medications.length} medication(s) for your condition:\n`;
            medications.forEach((med, index) => {
                summary += `${index + 1}. **${med.name}** - ${med.dosage}\n`;
            });
            summary += `\nDetailed instructions on how to take these medications are provided below.\n\n`;
        }
        
        // Add key findings in simple language (make it specific to actual findings)
        summary += `🔍 **Key Points from Your Report**\n\n`;
        const findingsLower = findings.toLowerCase();
        
        // Extract actual unique findings from the findings text
        const findingsList = findings.split('\n').filter(f => f.trim().length > 5).slice(0, 3);
        if (findingsList.length > 0) {
            summary += `Here are the main findings from your report:\n`;
            findingsList.forEach((finding, idx) => {
                if (idx < 3) {
                    summary += `• ${finding.replace(/^•\s*/, '').trim()}\n`;
                }
            });
            summary += `\n`;
        } else {
            // Fallback to generic description
            if (findingsLower.includes('normal') && !findingsLower.includes('abnormal')) {
                summary += `Good news! Most of your test results appear to be within normal ranges. `;
            } else if (findingsLower.includes('high') || findingsLower.includes('elevated')) {
                summary += `Some of your test results show elevated values that may need attention. `;
            } else if (findingsLower.includes('low') || findingsLower.includes('decreased')) {
                summary += `Some of your test results show low values that your doctor may want to monitor. `;
            } else {
                summary += `Your report contains important health information that should be reviewed. `;
            }
        }
        
        summary += `💡 **What You Should Do**\n\n`;
        summary += `1. Review all the information with your healthcare provider\n`;
        if (medications && medications.length > 0) {
            summary += `2. Follow the medication instructions carefully (see details below)\n`;
            summary += `3. Keep this report for your records\n`;
            summary += `4. Schedule any follow-up appointments as recommended\n`;
        } else {
            summary += `2. Keep this report for your records\n`;
            summary += `3. Schedule any follow-up appointments as recommended\n`;
        }
        
        return summary;
    }

    /**
     * Detect the type of report
     */
    detectReportType(text) {
        const lowerText = text.toLowerCase();
        if (lowerText.includes('blood') || lowerText.includes('cbc') || lowerText.includes('complete blood')) {
            return 'blood test report';
        } else if (lowerText.includes('lipid') || lowerText.includes('cholesterol')) {
            return 'lipid panel report';
        } else if (lowerText.includes('prescription') || lowerText.includes('medication')) {
            return 'prescription report';
        } else if (lowerText.includes('x-ray') || lowerText.includes('mri') || lowerText.includes('ct scan')) {
            return 'imaging report';
        } else if (lowerText.includes('diagnosis') || lowerText.includes('diagnosed')) {
            return 'diagnostic report';
        } else if (lowerText.includes('lab') || lowerText.includes('laboratory')) {
            return 'laboratory report';
        }
        return 'general medical report';
    }

    /**
     * Generate medication instructions in easy language
     */
    generateMedicationInstructions(medications) {
        if (!medications || medications.length === 0) {
            return 'No medications were found in this report.';
        }
        
        let instructions = '💊 **How to Take Your Medications**\n\n';
        instructions += 'Here are clear instructions for each medication prescribed:\n\n';
        
        medications.forEach((med, index) => {
            instructions += `**${index + 1}. ${med.name}**\n`;
            instructions += `   • **Dosage:** ${med.dosage}\n`;
            
            if (med.knownMed) {
                instructions += `   • **How to take:** ${med.knownMed.instructions}\n`;
            } else if (med.instructions && med.instructions !== 'Follow doctor\'s instructions') {
                instructions += `   • **How to take:** ${med.instructions}\n`;
            } else {
                // Extract timing from text if available
                const timing = this.extractTiming(med.instructions);
                if (timing) {
                    instructions += `   • **How to take:** ${timing}\n`;
                } else {
                    instructions += `   • **How to take:** Follow your doctor's instructions. If unsure, contact your pharmacist or doctor.\n`;
                }
            }
            
            instructions += `\n`;
        });
        
        instructions += `⚠️ **Important Reminders:**\n`;
        instructions += `• Always take medications exactly as prescribed\n`;
        instructions += `• Complete the full course of antibiotics even if you feel better\n`;
        instructions += `• Do not stop medications without consulting your doctor\n`;
        instructions += `• Store medications in a cool, dry place\n`;
        instructions += `• Keep medications out of reach of children\n`;
        
        return instructions;
    }

    /**
     * Extract timing information from instructions
     */
    extractTiming(instructions) {
        if (!instructions) return null;
        const lower = instructions.toLowerCase();
        
        if (lower.includes('once daily') || lower.includes('once a day') || lower.includes('1 time')) {
            return 'Take once daily, preferably at the same time each day';
        } else if (lower.includes('twice daily') || lower.includes('twice a day') || lower.includes('2 times')) {
            return 'Take twice daily, usually morning and evening';
        } else if (lower.includes('three times') || lower.includes('3 times') || lower.includes('thrice')) {
            return 'Take three times daily, usually with meals';
        } else if (lower.includes('before meal') || lower.includes('before food')) {
            return 'Take 30 minutes before meals';
        } else if (lower.includes('after meal') || lower.includes('after food') || lower.includes('with food')) {
            return 'Take with or after meals to reduce stomach upset';
        } else if (lower.includes('empty stomach')) {
            return 'Take on an empty stomach, 30-60 minutes before breakfast';
        }
        
        return null;
    }

    /**
     * Suggest alternative medications based on diagnosis
     */
    suggestAlternativeMedications(diagnosis, prescribedMeds) {
        if (!diagnosis) {
            return null;
        }
        
        const lowerDiagnosis = diagnosis.toLowerCase();
        const suggestions = [];
        
        // Find condition-based suggestions
        Object.keys(conditionMedications).forEach(condition => {
            if (lowerDiagnosis.includes(condition)) {
                const meds = conditionMedications[condition];
                meds.forEach(medName => {
                    // Check if this medication is already prescribed
                    const alreadyPrescribed = prescribedMeds && prescribedMeds.some(pm => 
                        pm.name.toLowerCase().includes(medName.toLowerCase()) || 
                        medName.toLowerCase().includes(pm.name.toLowerCase())
                    );
                    
                    if (!alreadyPrescribed) {
                        // Find medication info
                        const medKey = Object.keys(medicationDatabase).find(key => 
                            medicationDatabase[key].name.toLowerCase() === medName.toLowerCase()
                        );
                        
                        if (medKey) {
                            suggestions.push(medicationDatabase[medKey]);
                        } else {
                            suggestions.push({ name: medName, type: 'Alternative option' });
                        }
                    }
                });
            }
        });
        
        // Also suggest alternatives for prescribed medications
        if (prescribedMeds && prescribedMeds.length > 0) {
            prescribedMeds.forEach(prescribedMed => {
                const medKey = Object.keys(medicationDatabase).find(key => 
                    prescribedMed.name.toLowerCase().includes(key) || 
                    key.includes(prescribedMed.name.toLowerCase())
                );
                
                if (medKey && medicationDatabase[medKey].alternatives) {
                    medicationDatabase[medKey].alternatives.forEach(altMed => {
                        const alreadySuggested = suggestions.some(s => s.name === altMed);
                        if (!alreadySuggested) {
                            const altMedKey = Object.keys(medicationDatabase).find(key => 
                                medicationDatabase[key].name.toLowerCase() === altMed.toLowerCase()
                            );
                            if (altMedKey) {
                                suggestions.push(medicationDatabase[altMedKey]);
                            }
                        }
                    });
                }
            });
        }
        
        if (suggestions.length === 0) {
            return null;
        }
        
        let result = '💡 **Alternative Medications (Consult Your Doctor)**\n\n';
        result += 'These are alternative medications that may be used for similar conditions. ';
        result += '**Always consult your doctor before switching or adding any medication.**\n\n';
        
        const uniqueSuggestions = [];
        const seenNames = new Set();
        
        suggestions.forEach(suggestion => {
            if (!seenNames.has(suggestion.name)) {
                uniqueSuggestions.push(suggestion);
                seenNames.add(suggestion.name);
            }
        });
        
        uniqueSuggestions.slice(0, 5).forEach((suggestion, index) => {
            result += `${index + 1}. **${suggestion.name}**`;
            if (suggestion.type) {
                result += ` (${suggestion.type})`;
            }
            if (suggestion.commonDosage) {
                result += ` - Typical dosage: ${suggestion.commonDosage}`;
            }
            result += `\n`;
        });
        
        result += `\n⚠️ **Important:** These are general suggestions. Your doctor will choose the best medication based on your specific condition, medical history, and other factors. Never change medications without medical supervision.`;
        
        return result;
    }

    /**
     * Generate a summary of the report
     */
    generateSummary(text, findings) {
        const lowerText = text.toLowerCase();
        const lowerFindings = findings.toLowerCase();
        
        // Extract report type/name from filename or content
        let reportType = 'medical report';
        if (lowerText.includes('blood') || lowerText.includes('cbc') || lowerText.includes('complete blood')) {
            reportType = 'blood test report';
        } else if (lowerText.includes('lipid') || lowerText.includes('cholesterol')) {
            reportType = 'lipid panel report';
        } else if (lowerText.includes('prescription') || lowerText.includes('medication')) {
            reportType = 'prescription or medication report';
        } else if (lowerText.includes('x-ray') || lowerText.includes('mri') || lowerText.includes('ct scan')) {
            reportType = 'imaging report';
        } else if (lowerText.includes('diagnosis') || lowerText.includes('diagnosed')) {
            reportType = 'diagnostic report';
        }
        
        // Count specific findings
        const hasAbnormalValues = lowerFindings.includes('high') || lowerFindings.includes('low') || 
                                 lowerFindings.includes('elevated') || lowerFindings.includes('decreased') ||
                                 lowerFindings.includes('abnormal') || lowerFindings.includes('above') ||
                                 lowerFindings.includes('below');
        
        const hasLabValues = lowerFindings.includes('hemoglobin') || lowerFindings.includes('glucose') ||
                            lowerFindings.includes('cholesterol') || lowerFindings.includes('wbc') ||
                            lowerFindings.includes('rbc') || lowerFindings.includes('creatinine');
        
        const hasDiagnosis = lowerText.includes('diagnosis') || lowerText.includes('diagnosed') ||
                            lowerText.includes('condition') || lowerText.includes('finding');
        
        // Build dynamic summary
        let summary = `This ${reportType} has been analyzed. `;
        
        if (hasLabValues) {
            summary += `The report contains laboratory test results. `;
        }
        
        if (hasAbnormalValues) {
            summary += `Some values appear to be outside normal ranges and may require attention. `;
        } else if (hasLabValues) {
            summary += `The laboratory values appear to be within normal ranges. `;
        }
        
        if (hasDiagnosis) {
            summary += `Diagnostic information has been identified in the report. `;
        }
        
        // Extract a key sentence from the report
        const sentences = text.split(/[.!?]\s+/).filter(s => s.length > 30 && s.length < 150);
        if (sentences.length > 0) {
            const keySentence = sentences[0];
            if (keySentence.length > 20) {
                summary += `Key information: ${keySentence.substring(0, 100)}${keySentence.length > 100 ? '...' : ''}. `;
            }
        }
        
        summary += `Please review the detailed findings below and consult with your healthcare provider for proper interpretation and any necessary follow-up actions.`;
        
        return summary;
    }

    /**
     * Extract and explain medical terms
     */
    extractMedicalTerms(text, lowerText) {
        const foundTerms = [];
        const explainedTerms = new Set();
        
        // Check for medical terms
        Object.keys(medicalTerms).forEach(term => {
            if (lowerText.includes(term) && term.length > 3) {
                if (!explainedTerms.has(term)) {
                    foundTerms.push({
                        term: medicalTerms[term].term,
                        explanation: medicalTerms[term].explanation
                    });
                    explainedTerms.add(term);
                }
            }
        });
        
        // Check for abbreviations
        Object.keys(medicalAbbreviations).forEach(abbr => {
            if (lowerText.includes(abbr)) {
                if (!explainedTerms.has(abbr)) {
                    foundTerms.push({
                        term: `${abbr.toUpperCase()} (${medicalAbbreviations[abbr]})`,
                        explanation: `This is a common medical abbreviation. ${medicalAbbreviations[abbr]} is a standard test or measurement used in medical practice.`
                    });
                    explainedTerms.add(abbr);
                }
            }
        });
        
        if (foundTerms.length === 0) {
            return 'No specific medical terminology requiring explanation was found in this report.';
        }
        
        return foundTerms.map(t => `• ${t.term}: ${t.explanation}`).join('\n\n');
    }

    /**
     * Generate recommendations based on findings
     */
    generateRecommendations(findings, terms, diagnosis, medications) {
        const recommendations = [];
        const findingsLower = findings.toLowerCase();
        const termsLower = terms.toLowerCase();
        
        // Analyze specific conditions found by checking actual values in findings
        const extractValue = (text, pattern) => {
            const match = text.match(pattern);
            if (match && match[1]) {
                const value = parseFloat(match[1].replace(/,/g, ''));
                return isNaN(value) ? null : value;
            }
            return null;
        };
        
        const checkValue = (text, pattern, threshold, isHigh) => {
            const value = extractValue(text, pattern);
            if (value !== null) {
                return isHigh ? value > threshold : value < threshold;
            }
            return false;
        };
        
        const hasHighGlucose = findingsLower.includes('glucose') && 
                              (checkValue(findingsLower, /glucose[^:]*:\s*([0-9.]+)/i, 100, true) || 
                               findingsLower.includes('high glucose') || findingsLower.includes('elevated glucose'));
        
        const hasHighCholesterol = findingsLower.includes('cholesterol') && 
                                   (checkValue(findingsLower, /cholesterol[^:]*:\s*([0-9.]+)/i, 200, true) ||
                                    findingsLower.includes('high cholesterol') || findingsLower.includes('elevated cholesterol'));
        
        const hasHighLDL = findingsLower.includes('ldl') && 
                          (checkValue(findingsLower, /ldl[^:]*:\s*([0-9.]+)/i, 100, true) ||
                           findingsLower.includes('high ldl') || findingsLower.includes('elevated ldl'));
        
        const hasLowHemoglobin = findingsLower.includes('hemoglobin') && 
                                (checkValue(findingsLower, /hemoglobin[^:]*:\s*([0-9.]+)/i, 12, false) ||
                                 findingsLower.includes('low hemoglobin') || findingsLower.includes('decreased hemoglobin'));
        
        const hasHighWBC = findingsLower.includes('wbc') && 
                          (checkValue(findingsLower, /wbc[^:]*:\s*([0-9,]+)/i, 11000, true) ||
                           findingsLower.includes('high wbc') || findingsLower.includes('elevated wbc'));
        
        const hasHighCreatinine = findingsLower.includes('creatinine') && 
                                 (checkValue(findingsLower, /creatinine[^:]*:\s*([0-9.]+)/i, 1.2, true) ||
                                  findingsLower.includes('high creatinine') || findingsLower.includes('elevated creatinine'));
        
        // General recommendations (always include)
        recommendations.push('• Review all findings with your healthcare provider for proper interpretation');
        recommendations.push('• Keep a copy of this report for your medical records');
        
        // Add medication-specific recommendations
        if (medications && medications.length > 0) {
            recommendations.push(`• You have been prescribed ${medications.length} medication(s) - follow the instructions carefully`);
            recommendations.push('• Take medications at the same time each day to maintain consistent levels');
            recommendations.push('• Do not skip doses - if you miss a dose, take it as soon as you remember (unless it\'s almost time for the next dose)');
            recommendations.push('• Complete the full course of any antibiotics, even if you start feeling better');
        }
        
        // Add diagnosis-specific recommendations
        if (diagnosis) {
            const lowerDiagnosis = diagnosis.toLowerCase();
            if (lowerDiagnosis.includes('infection') || lowerDiagnosis.includes('bacterial')) {
                recommendations.push('• Rest and stay hydrated to help your body fight the infection');
                recommendations.push('• Monitor your symptoms and contact your doctor if they worsen');
            }
            if (lowerDiagnosis.includes('diabetes') || lowerDiagnosis.includes('blood sugar')) {
                recommendations.push('• Monitor your blood sugar levels regularly as recommended by your doctor');
                recommendations.push('• Follow a balanced diet and maintain regular meal times');
            }
            if (lowerDiagnosis.includes('hypertension') || lowerDiagnosis.includes('blood pressure')) {
                recommendations.push('• Monitor your blood pressure regularly');
                recommendations.push('• Reduce sodium intake and maintain a healthy lifestyle');
            }
        }
        
        // Specific recommendations based on actual findings
        if (hasHighGlucose || findingsLower.includes('diabetes')) {
            recommendations.push('• Blood sugar levels may need attention - discuss dietary modifications, exercise, and monitoring with your doctor');
            recommendations.push('• Consider regular glucose monitoring if recommended by your healthcare provider');
        }
        
        if (hasHighCholesterol || hasHighLDL || findingsLower.includes('lipid')) {
            recommendations.push('• Cholesterol levels may require management - discuss heart-healthy diet, exercise, and potential medication options with your doctor');
            recommendations.push('• Consider lifestyle modifications including reducing saturated fats and increasing physical activity');
        }
        
        if (hasLowHemoglobin || findingsLower.includes('anemia')) {
            recommendations.push('• Hemoglobin levels may be low - discuss potential causes (such as iron deficiency) and treatment options with your doctor');
            recommendations.push('• Consider iron-rich foods or supplements if recommended by your healthcare provider');
        }
        
        if (hasHighWBC || findingsLower.includes('infection')) {
            recommendations.push('• White blood cell count may indicate an infection - follow any prescribed treatment plan and complete antibiotic courses as directed');
        }
        
        if (hasHighCreatinine || findingsLower.includes('kidney') || findingsLower.includes('renal')) {
            recommendations.push('• Kidney function markers may need attention - discuss with your doctor about potential causes and monitoring');
            recommendations.push('• Stay well-hydrated and follow any dietary restrictions recommended by your healthcare provider');
        }
        
        if (findingsLower.includes('hypertension') || findingsLower.includes('blood pressure') && 
            (findingsLower.includes('high') || findingsLower.includes('elevated'))) {
            recommendations.push('• Blood pressure management may be needed - discuss lifestyle changes and medication options with your doctor');
            recommendations.push('• Monitor blood pressure regularly and follow your doctor\'s recommendations');
        }
        
        // Check for any elevated values
        if ((findingsLower.includes('high') || findingsLower.includes('elevated')) && 
            !hasHighGlucose && !hasHighCholesterol && !hasHighLDL && !hasHighWBC && !hasHighCreatinine) {
            recommendations.push('• Some values appear elevated - discuss with your doctor about potential causes and whether treatment is needed');
        }
        
        // Check for any low values
        if ((findingsLower.includes('low') || findingsLower.includes('decreased')) && !hasLowHemoglobin) {
            recommendations.push('• Some values appear low - your doctor can help determine if this requires attention or treatment');
        }
        
        // Always include these
        recommendations.push('• Follow up with your doctor if you have any concerns or questions about these results');
        recommendations.push('• Maintain regular check-ups and preventive care');
        recommendations.push('• Keep track of your health metrics over time to identify trends');
        
        return recommendations.join('\n');
    }

    /**
     * Get context around a term
     */
    getContext(text, term, contextLength = 50) {
        const index = text.toLowerCase().indexOf(term);
        if (index === -1) return null;
        
        const start = Math.max(0, index - contextLength);
        const end = Math.min(text.length, index + term.length + contextLength);
        return text.substring(start, end).trim();
    }

    /**
     * Save analyzed report
     */
    saveReport(userId, analysis, reportId) {
        const reportData = {
            id: reportId,
            userId: userId,
            timestamp: new Date().toISOString(),
            filename: analysis.filename,
            analysis: {
                summary: analysis.summary,
                findings: analysis.findings,
                recommendations: analysis.recommendations,
                terms: analysis.terms,
                diagnosis: analysis.diagnosis,
                medications: analysis.medications,
                medicationInstructions: analysis.medicationInstructions,
                alternativeMedications: analysis.alternativeMedications
            }
        };
        
        const filePath = path.join(this.reportsDir, `${reportId}.json`);
        fs.writeFileSync(filePath, JSON.stringify(reportData, null, 2));
        
        return reportData;
    }

    /**
     * Load a saved report
     */
    loadReport(reportId) {
        const filePath = path.join(this.reportsDir, `${reportId}.json`);
        if (fs.existsSync(filePath)) {
            return JSON.parse(fs.readFileSync(filePath, 'utf8'));
        }
        return null;
    }

    /**
     * Get user's report history
     */
    getUserReports(userId) {
        const reports = [];
        
        if (!fs.existsSync(this.reportsDir)) {
            return reports;
        }
        
        const files = fs.readdirSync(this.reportsDir);
        files.forEach(file => {
            if (file.endsWith('.json')) {
                try {
                    const reportData = JSON.parse(fs.readFileSync(path.join(this.reportsDir, file), 'utf8'));
                    if (reportData.userId === userId) {
                        reports.push({
                            id: reportData.id,
                            filename: reportData.filename,
                            timestamp: reportData.timestamp
                        });
                    }
                } catch (e) {
                    console.error(`Error reading report file ${file}:`, e);
                }
            }
        });
        
        // Sort by timestamp, newest first
        return reports.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    }

    /**
     * Generate downloadable report (PDF text format)
     */
    generateDownloadableReport(reportData) {
        let report = '='.repeat(60) + '\n';
        report += 'MEDICAL REPORT ANALYSIS\n';
        report += '='.repeat(60) + '\n\n';
        report += `Report ID: ${reportData.id}\n`;
        report += `Original File: ${reportData.filename}\n`;
        report += `Analysis Date: ${new Date(reportData.timestamp).toLocaleString()}\n\n`;
        report += '='.repeat(60) + '\n';
        report += 'SUMMARY\n';
        report += '='.repeat(60) + '\n\n';
        report += reportData.analysis.summary + '\n\n';
        report += '='.repeat(60) + '\n';
        report += 'KEY FINDINGS\n';
        report += '='.repeat(60) + '\n\n';
        report += reportData.analysis.findings + '\n\n';
        report += '='.repeat(60) + '\n';
        report += 'RECOMMENDATIONS\n';
        report += '='.repeat(60) + '\n\n';
        report += reportData.analysis.recommendations + '\n\n';
        report += '='.repeat(60) + '\n';
        report += 'MEDICAL TERMS EXPLAINED\n';
        report += '='.repeat(60) + '\n\n';
        report += reportData.analysis.terms + '\n\n';
        report += '='.repeat(60) + '\n';
        report += 'IMPORTANT DISCLAIMER\n';
        report += '='.repeat(60) + '\n\n';
        report += 'This analysis is for informational purposes only and should not replace professional medical advice, diagnosis, or treatment. Always consult with qualified healthcare providers for proper interpretation of medical reports and any health concerns.\n\n';
        report += 'Generated by MedExplain AI\n';
        report += '='.repeat(60) + '\n';
        
        return report;
    }
}

module.exports = ReportAnalyzer;

