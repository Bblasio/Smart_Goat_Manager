import React, { useState, useEffect, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useUnits } from '../context/UnitsContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { RecordType, ExpenseCategory, UserRole, SaleRecord } from '../types';
import { X, Check, Baby, Milk, Stethoscope, FileSpreadsheet, ShieldCheck, FileText } from 'lucide-react';
import { ExcelImportModal } from './ExcelImportModal';
import { SalesInvoiceModal } from './SalesInvoiceModal';
import { generateInvoiceNumber } from '../utils/dateFilter';
import { ButtonLoader } from './loaders';
import {
  isGoatKid,
  formatGoatAgeShort,
  MIN_BREEDING_AGE_MONTHS
} from '../utils/breedingHelper';
import {
  getSoldOrDeadIdentifiers,
  isIdentifierSoldOrDead,
  isGoatStatusExited,
} from '../utils/healthMetricsHelper';

interface AddRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultType?: RecordType;
  defaultGroup?: 'A' | 'B' | 'C' | 'D';
  prefillGoatTag?: string;
}

export const AddRecordModal: React.FC<AddRecordModalProps> = ({
  isOpen,
  onClose,
  defaultType = 'goat',
  defaultGroup,
  prefillGoatTag,
}) => {
  const {
    addGoat,
    updateGoat,
    breeding,
    addBreeding,
    updateBreeding,
    deleteBreeding,
    addHealth,
    addSale,
    addExpense,
    addWorker,
    addMilk,
    addKidGrowthRecord,
    kidGrowthRecords,
    goats,
    sales,
    mortalities,
    activeRole
  } = useFarm();
  const soldOrDeadIds = useMemo(
    () => getSoldOrDeadIdentifiers(goats, sales, mortalities, kidGrowthRecords),
    [goats, sales, mortalities, kidGrowthRecords]
  );
  const nurseryKidsForSale = useMemo(() => {
    const goatTags = new Set(goats.map(g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase()));
    return kidGrowthRecords.filter(k => {
      const kTag = (k.kid_tag || '').replace(/^#+/, '').trim().toUpperCase();
      return !goatTags.has(kTag);
    });
  }, [goats, kidGrowthRecords]);
  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { currency, weightUnit, milkUnit, formatCurrency } = useUnits();
  const [recordType, setRecordType] = useState<RecordType>(defaultType === 'kid_growth' ? 'goat' : defaultType);
  const [isExcelOpen, setIsExcelOpen] = useState(false);

  const todayStr = new Date().toISOString().split('T')[0];

  // Helper to calculate expected birth date (mating + gestation days)
  const calcExpectedBirth = (matingDateStr: string, days: number = 150) => {
    try {
      const d = new Date(matingDateStr);
      d.setDate(d.getDate() + Number(days));
      return d.toISOString().split('T')[0];
    } catch {
      return '';
    }
  };

  // Expense form state
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('Feed');
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(todayStr);
  const [expReceipt, setExpReceipt] = useState('');
  const [expNotes, setExpNotes] = useState('');

  // Goat form state
  const [goatTag, setGoatTag] = useState('');
  const [goatName, setGoatName] = useState('');
  const [goatBreed, setGoatBreed] = useState('');
  const [goatGender, setGoatGender] = useState<'Male' | 'Female'>('Female');
  const [goatDob, setGoatDob] = useState('');
  const [goatWeight, setGoatWeight] = useState('');
  const [goatStatus, setGoatStatus] = useState<'Active' | 'Quarantine'>('Active');
  const [goatGroup, setGoatGroup] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [goatSeller, setGoatSeller] = useState('');
  const [goatPrice, setGoatPrice] = useState('');
  const [goatPhoto, setGoatPhoto] = useState<string | undefined>(undefined);

  // Kid form state
  const [kidTag, setKidTag] = useState('');
  const [kidName, setKidName] = useState('');
  const [kidBreed, setKidBreed] = useState('');
  const [kidGender, setKidGender] = useState<'Male' | 'Female'>('Male');
  const [kidDob, setKidDob] = useState('');
  const [kidDamTag, setKidDamTag] = useState('');
  const [kidSireTag, setKidSireTag] = useState('');
  const [kidBirthWeight, setKidBirthWeight] = useState('');
  const [kidStatus, setKidStatus] = useState<'Nursing' | 'Weaned' | 'Retained'>('Nursing');
  const [kidNotes, setKidNotes] = useState('');

  // Breeding form state
  const [breedFemale, setBreedFemale] = useState('');
  const [breedMale, setBreedMale] = useState('');
  const [matingDate, setMatingDate] = useState(todayStr);
  const [gestationDays, setGestationDays] = useState('150');
  const [expectedBirth, setExpectedBirth] = useState(() => calcExpectedBirth(todayStr, 150));

  // Health form state
  const [healthGoatId, setHealthGoatId] = useState('');
  const [healthCondition, setHealthCondition] = useState('');
  const [healthTreatment, setHealthTreatment] = useState('');
  const [healthStatus, setHealthStatus] = useState<'Healthy' | 'Under Treatment' | 'Critical' | 'Recovered' | 'Observation'>('Healthy');
  const [healthDate, setHealthDate] = useState(todayStr);
  const [checkupType, setCheckupType] = useState<'Routine' | 'Pregnancy Check' | 'Vaccination' | 'Deworming' | 'Illness'>('Routine');
  const [isPregnant, setIsPregnant] = useState(false);
  const [fetalAgeDays, setFetalAgeDays] = useState('60');
  const [vetName, setVetName] = useState('');

  // Sales form state — supports 1 or multiple goats/kids on one invoice
  const [saleItems, setSaleItems] = useState<Array<{
    key: string;
    tag: string;
    label: string;
    kind: 'goat' | 'kid';
    goatId?: string;
    buyingPrice: string;
    salePrice: string;
  }>>([]);
  const [saleBuyer, setSaleBuyer] = useState('');
  const [saleDate, setSaleDate] = useState(todayStr);
  const [autoGenerateInvoice, setAutoGenerateInvoice] = useState(true);
  const [createdInvoiceSales, setCreatedInvoiceSales] = useState<SaleRecord[]>([]);

  const handleAddSaleAnimal = (selectedTag: string) => {
    if (!selectedTag) return;
    setErrorMsg('');
    const upper = selectedTag.trim().toUpperCase();
    const cleanNoHash = upper.replace(/^#+/, '');

    if (saleItems.some(i => i.tag.replace(/^#+/, '').toUpperCase() === cleanNoHash)) {
      return;
    }

    const g = goats.find(
      item =>
        item.tag_number.toUpperCase() === upper ||
        item.tag_number.replace(/^#+/, '').toUpperCase() === cleanNoHash ||
        item.id === selectedTag
    );
    if (g) {
      setSaleItems(prev => [
        ...prev,
        {
          key: `g-${g.id}`,
          tag: g.tag_number,
          label: `${g.tag_number}${g.name ? ` • ${g.name}` : ''}`,
          kind: 'goat',
          goatId: g.id,
          buyingPrice: g.purchase_price != null && g.purchase_price > 0 ? String(g.purchase_price) : '',
          salePrice: '',
        },
      ]);
      return;
    }

    const k = nurseryKidsForSale.find(
      item =>
        (item.kid_tag || '').toUpperCase() === upper ||
        (item.kid_tag || '').replace(/^#+/, '').toUpperCase() === cleanNoHash ||
        item.id === selectedTag
    );
    if (k) {
      setSaleItems(prev => [
        ...prev,
        {
          key: `k-${k.id}`,
          tag: k.kid_tag,
          label: `${k.kid_tag}${k.kid_name ? ` • ${k.kid_name}` : ''} (Kid)`,
          kind: 'kid',
          buyingPrice: '',
          salePrice: '',
        },
      ]);
    }
  };

  // Worker form state
  const [workerName, setWorkerName] = useState('');
  const [workerUsername, setWorkerUsername] = useState('');
  const [workerPhone, setWorkerPhone] = useState('');
  const [workerLocation, setWorkerLocation] = useState('');
  const [workerRole, setWorkerRole] = useState<UserRole>('Staff');
  const [workerEmail, setWorkerEmail] = useState('');
  const [workerPassword, setWorkerPassword] = useState('password123');

  // Milk form state
  const [milkGoatId, setMilkGoatId] = useState('');
  const [milkDate, setMilkDate] = useState(todayStr);
  const [morningLiters, setMorningLiters] = useState('2.0');
  const [eveningLiters, setEveningLiters] = useState('1.5');

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setSuccessMsg('');
    const nextType: RecordType = defaultType === 'kid_growth' ? 'goat' : defaultType;
    setRecordType(nextType);
    if (defaultGroup) {
      setGoatGroup(defaultGroup);
    }
    if (prefillGoatTag) {
      const clean = prefillGoatTag.replace(/^#+/, '').trim();
      const matched = goats.find(
        g => g.tag_number.replace(/^#+/, '').trim().toUpperCase() === clean.toUpperCase()
      );
      const resolvedTag = matched ? matched.tag_number : clean;
      if (nextType === 'health') setHealthGoatId(resolvedTag);
      else if (nextType === 'milk') setMilkGoatId(resolvedTag);
      else if (nextType === 'sale') {
        if (matched) {
          setSaleItems([
            {
              key: `g-${matched.id}`,
              tag: matched.tag_number,
              label: `${matched.tag_number}${matched.name ? ` • ${matched.name}` : ''}`,
              kind: 'goat',
              goatId: matched.id,
              buyingPrice:
                matched.purchase_price != null && matched.purchase_price > 0
                  ? String(matched.purchase_price)
                  : '',
              salePrice: '',
            },
          ]);
        } else {
          const matchedKid = kidGrowthRecords.find(
            k =>
              (k.kid_tag || '').replace(/^#+/, '').trim().toUpperCase() === clean.toUpperCase()
          );
          if (matchedKid) {
            setSaleItems([
              {
                key: `k-${matchedKid.id}`,
                tag: matchedKid.kid_tag,
                label: `${matchedKid.kid_tag}${matchedKid.kid_name ? ` • ${matchedKid.kid_name}` : ''} (Kid)`,
                kind: 'kid',
                buyingPrice: '',
                salePrice: '',
              },
            ]);
          }
        }
      } else if (nextType === 'breeding') {
        if (matched?.gender === 'Male') setBreedMale(resolvedTag);
        else setBreedFemale(resolvedTag);
      }
    }
  }, [isOpen, defaultType, defaultGroup, prefillGoatTag]);

  if (!isOpen) return null;

  const handleMatingOrGestationChange = (date: string, days: string) => {
    setMatingDate(date);
    setGestationDays(days);
    const calculated = calcExpectedBirth(date, parseInt(days) || 150);
    setExpectedBirth(calculated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    setIsSubmitting(true);
    try {
      await runWithLoading(async () => {
        if (recordType === 'goat') {
          if (!goatTag.trim() || !goatBreed.trim()) {
            setErrorMsg('Tag Number and Breed are required.');
            return;
          }
          const priceNum = goatPrice ? parseFloat(goatPrice) : undefined;
          const parsedWeight = goatWeight.trim() ? parseFloat(goatWeight) : undefined;
          const cleanTag = goatTag.trim().replace(/^#+/, '').toUpperCase();
          const isQuarantine = goatStatus === 'Quarantine';
          await addGoat({
            tag_number: cleanTag,
            name: goatName.trim() || undefined,
            breed: goatBreed.trim(),
            gender: goatGender,
            dob: goatDob,
            weight_kg: parsedWeight !== undefined && !isNaN(parsedWeight) && parsedWeight > 0 ? parsedWeight : undefined,
            status: isQuarantine ? 'Quarantine' : 'Active',
            group: goatGroup,
            seller_name: goatSeller.trim() || undefined,
            purchase_price: priceNum,
            quarantine_days: isQuarantine ? 30 : undefined,
            photo_url: goatPhoto || undefined,
          });
          if (isQuarantine) {
            setSuccessMsg(`Goat ${cleanTag}${goatName ? ` (${goatName})` : ''} registered in Group ${goatGroup} and placed into 30-day Quarantine!`);
          } else {
            setSuccessMsg(`Goat ${cleanTag}${goatName ? ` (${goatName})` : ''} registered in Group ${goatGroup} as Active!`);
          }
          setGoatTag('');
          setGoatName('');
          setGoatBreed('');
          setGoatDob('');
          setGoatWeight('');
          setGoatSeller('');
          setGoatPrice('');
          setGoatStatus('Active');
          setGoatPhoto(undefined);
        } else if (recordType === 'kid_growth') {
        if (!kidTag.trim() || !kidBreed.trim()) {
          setErrorMsg('Kid Ear Tag and Breed are required.');
          return;
        }
        const cleanTag = kidTag.trim().replace(/^#+/, '').toUpperCase();
        const cleanName = kidName.trim() || undefined;
        const cleanBreed = kidBreed.trim();
        const parsedBirthWt = kidBirthWeight.trim() ? parseFloat(kidBirthWeight) : undefined;
        const birthWeight = parsedBirthWt !== undefined && !isNaN(parsedBirthWt) && parsedBirthWt > 0 ? parsedBirthWt : undefined;

        // Enroll in general adult herd records if status is 'Retained'
        // Kids with 'Nursing' or 'Weaned' remain in nursery tracking until moved to adult herd
        if (kidStatus === 'Retained') {
          const existingGoat = goats.find(g => g.tag_number.toUpperCase() === cleanTag);
          if (!existingGoat) {
            await addGoat({
              tag_number: cleanTag,
              name: cleanName,
              breed: cleanBreed,
              gender: kidGender,
              dob: kidDob,
              weight_kg: birthWeight,
              status: 'Active',
              dam_tag: kidDamTag.trim() || undefined,
              sire_tag: kidSireTag.trim() || undefined,
            });
          }
        } else {
          await addKidGrowthRecord({
            kid_tag: cleanTag,
            kid_name: cleanName,
            gender: kidGender,
            breed: cleanBreed,
            dob: kidDob,
            dam_tag: kidDamTag.trim() || undefined,
            sire_tag: kidSireTag.trim() || undefined,
            birth_weight_kg: birthWeight as any,
            target_weaning_weight_kg: 15.0,
            status: kidStatus,
            notes: kidNotes.trim() || undefined,
          });
        }

        // If Dam Tag provided, remove matching active breeding schedule from breeding records
        if (kidDamTag.trim()) {
          const cleanDam = kidDamTag.trim().toUpperCase();
          const activeBreedings = breeding.filter(
            b => b.female_id.trim().toUpperCase() === cleanDam
          );
          for (const ab of activeBreedings) {
            await deleteBreeding(ab.id);
          }
          const damGoat = goats.find(
            g =>
              g.tag_number.trim().toUpperCase() === cleanDam ||
              g.id === cleanDam ||
              (g.name && g.name.trim().toUpperCase() === cleanDam)
          );
          if (damGoat) {
            await updateGoat(damGoat.id, { status: 'Active' });
          }
        }

        setSuccessMsg(`Kid ${cleanTag} added to ${kidStatus === 'Retained' ? 'adult herd' : 'nursery'}.`);
        setKidTag('');
        setKidName('');
        setKidBreed('');
        setKidDob('');
        setKidBirthWeight('');
        setKidNotes('');
      } else if (recordType === 'breeding') {
        if (!breedFemale.trim() || !breedMale.trim()) {
          setErrorMsg('Both Female Tag and Male Tag are required.');
          return;
        }
        const cleanFemale = breedFemale.trim().toUpperCase();
        const cleanMale = breedMale.trim().toUpperCase();

        const femaleGoat = goats.find(
          g => g.tag_number.trim().toUpperCase() === cleanFemale || g.id === cleanFemale
        );
        if (
          isIdentifierSoldOrDead(cleanFemale, soldOrDeadIds) ||
          (femaleGoat && (isGoatStatusExited(femaleGoat.status, femaleGoat.death_date) || isIdentifierSoldOrDead(femaleGoat.tag_number, soldOrDeadIds) || isIdentifierSoldOrDead(femaleGoat.id, soldOrDeadIds)))
        ) {
          setErrorMsg(`Cannot record breeding: Doe ${cleanFemale} is no longer on the farm (Sold or Deceased).`);
          return;
        }
        if (femaleGoat && isGoatKid(femaleGoat, kidGrowthRecords)) {
          const ageLabel = formatGoatAgeShort(femaleGoat.dob);
          setErrorMsg(
            `Underage Dam: Doe ${cleanFemale} is an immature kid (${ageLabel}). Goats must be at least 8 months old for breeding.`
          );
          return;
        }

        const maleGoat = goats.find(
          g => g.tag_number.trim().toUpperCase() === cleanMale || g.id === cleanMale
        );
        if (
          isIdentifierSoldOrDead(cleanMale, soldOrDeadIds) ||
          (maleGoat && (isGoatStatusExited(maleGoat.status, maleGoat.death_date) || isIdentifierSoldOrDead(maleGoat.tag_number, soldOrDeadIds) || isIdentifierSoldOrDead(maleGoat.id, soldOrDeadIds)))
        ) {
          setErrorMsg(`Cannot record breeding: Buck ${cleanMale} is no longer on the farm (Sold or Deceased).`);
          return;
        }
        if (maleGoat && isGoatKid(maleGoat, kidGrowthRecords)) {
          const ageLabel = formatGoatAgeShort(maleGoat.dob);
          setErrorMsg(
            `Underage Sire: Buck ${cleanMale} is an immature kid (${ageLabel}). Goats must be at least 8 months old for breeding.`
          );
          return;
        }

        const activeExisting = breeding.find(
          b => b.female_id.trim().toUpperCase() === cleanFemale && (b.status === 'Active' || !b.status)
        );
        if (activeExisting) {
          setErrorMsg(
            `Doe ${cleanFemale} already has an active breeding schedule paired with Sire ${activeExisting.male_id} (Expected delivery: ${activeExisting.expected_birth}). Please update the existing record or record birth first.`
          );
          return;
        }

        const gDays = parseInt(gestationDays) || 150;
        const calcBirth = expectedBirth || calcExpectedBirth(matingDate, gDays);
        await addBreeding({
          female_id: cleanFemale,
          male_id: cleanMale,
          mating_date: matingDate,
          expected_birth: calcBirth,
          gestation_days: gDays,
          status: 'Active',
          notes: undefined,
        });
        setSuccessMsg(`Breeding schedule saved! Expected delivery: ${calcBirth}`);
        setBreedFemale('');
        setBreedMale('');
      } else if (recordType === 'health') {
        if (!healthGoatId.trim()) {
          setErrorMsg('Goat Tag ID is required.');
          return;
        }
        const cleanTag = healthGoatId.trim().toUpperCase();
        const matchedGoat = goats.find(g => (g.tag_number || '').trim().toUpperCase() === cleanTag || g.id === cleanTag || (g.name && g.name.trim().toUpperCase() === cleanTag));
        if (matchedGoat && (matchedGoat.status === 'Sold' || isIdentifierSoldOrDead(matchedGoat.tag_number, soldOrDeadIds) && sales.some(s => (s.goat_id || '').replace(/^#+/, '').trim().toUpperCase() === (matchedGoat.tag_number || '').replace(/^#+/, '').trim().toUpperCase()))) {
          setErrorMsg(`Goat ${matchedGoat.tag_number || cleanTag} has already been sold and is no longer on the farm.`);
          return;
        }
        if (
          (matchedGoat && isGoatStatusExited(matchedGoat.status, matchedGoat.death_date)) ||
          isIdentifierSoldOrDead(cleanTag, soldOrDeadIds) ||
          (matchedGoat && (isIdentifierSoldOrDead(matchedGoat.tag_number, soldOrDeadIds) || isIdentifierSoldOrDead(matchedGoat.id, soldOrDeadIds)))
        ) {
          setErrorMsg(`Goat ${matchedGoat?.tag_number || cleanTag} is no longer active on the farm (Sold or Deceased).`);
          return;
        }
        await addHealth({
          goat_id: healthGoatId.trim().toUpperCase(),
          condition: healthCondition.trim() || 'General Health Check',
          treatment: healthTreatment.trim() || 'Observation',
          status: healthStatus,
          checkup_date: healthDate,
          checkup_type: checkupType,
          is_pregnant: isPregnant,
          fetal_age_days: isPregnant ? parseInt(fetalAgeDays) || undefined : undefined,
          custom_gestation_days: isPregnant ? 150 : undefined,
          vet_name: vetName.trim() || 'Attending Vet',
        });
        setSuccessMsg(`Health record added for ${healthGoatId.trim().toUpperCase()}`);
        setHealthGoatId('');
        setHealthCondition('');
        setHealthTreatment('');
      } else if (recordType === 'sale') {
        if (saleItems.length === 0) {
          setErrorMsg('Please select at least one goat or kid to sell.');
          return;
        }
        for (const item of saleItems) {
          const numericPrice = parseFloat(item.salePrice);
          if (!item.salePrice || isNaN(numericPrice) || numericPrice <= 0) {
            setErrorMsg(`Please enter a valid sale price for ${item.tag}.`);
            return;
          }
          if (item.kind === 'goat') {
            const g = goats.find(x => x.id === item.goatId || x.tag_number === item.tag);
            if (!g) {
              setErrorMsg(`"${item.tag}" was not found in your herd.`);
              return;
            }
            if (
              g.status === 'Sold' ||
              isGoatStatusExited(g.status, g.death_date) ||
              isIdentifierSoldOrDead(g.tag_number, soldOrDeadIds) ||
              isIdentifierSoldOrDead(g.id, soldOrDeadIds)
            ) {
              setErrorMsg(`${item.tag} is already Sold or Deceased.`);
              return;
            }
          } else {
            const k = kidGrowthRecords.find(x => x.kid_tag === item.tag);
            if (k && (k.status === 'Sold' || k.status === 'Dead' || isIdentifierSoldOrDead(k.kid_tag, soldOrDeadIds) || isIdentifierSoldOrDead(k.id, soldOrDeadIds))) {
              setErrorMsg(`${item.tag} is already Sold or Deceased.`);
              return;
            }
          }
        }

        const sharedInvoiceNo = generateInvoiceNumber(saleDate);
        const createdList: SaleRecord[] = [];
        let totalPrice = 0;
        let totalCost = 0;

        for (const item of saleItems) {
          const numericPrice = parseFloat(item.salePrice);
          const existingGoat = item.kind === 'goat' ? goats.find(g => g.id === item.goatId || g.tag_number === item.tag) : undefined;
          const baseCost = existingGoat ? Number(existingGoat.purchase_price || 0) : 0;
          const purchaseCost = item.buyingPrice !== '' ? (parseFloat(item.buyingPrice) || 0) : baseCost;
          const created = await addSale({
            goat_id: item.tag,
            buyer_name: saleBuyer.trim() || 'Private Buyer',
            invoice_number: sharedInvoiceNo,
            price: numericPrice,
            sale_date: saleDate,
            purchase_price: purchaseCost,
            profit_loss: numericPrice - purchaseCost,
            seller_name: existingGoat?.seller_name,
            group: existingGoat?.group,
          });
          if (existingGoat && item.buyingPrice !== '' && existingGoat.purchase_price !== purchaseCost) {
            await updateGoat(existingGoat.id, { purchase_price: purchaseCost }).catch(() => {});
          }
          createdList.push(created);
          totalPrice += numericPrice;
          totalCost += purchaseCost;
        }

        const profitLossVal = totalPrice - totalCost;
        setSuccessMsg(
          createdList.length > 1
            ? `${createdList.length} animals sold (${sharedInvoiceNo})! Total: ${formatCurrency(totalPrice)} • Profit: ${profitLossVal >= 0 ? `+${formatCurrency(profitLossVal)}` : formatCurrency(profitLossVal)}.`
            : `Sale of ${createdList[0]?.goat_id.replace(/^#+/, '')} recorded! Sale Price: ${formatCurrency(totalPrice)} • Buying Price: ${formatCurrency(totalCost)} • Profit: ${profitLossVal >= 0 ? `+${formatCurrency(profitLossVal)}` : formatCurrency(profitLossVal)}.`
        );
        setSaleItems([]);
        setSaleBuyer('');
        if (autoGenerateInvoice && createdList.length > 0) {
          setCreatedInvoiceSales(createdList);
        }
      } else if (recordType === 'expense') {
        if (!expTitle.trim()) {
          setErrorMsg('Expense description is required.');
          return;
        }
        const numericAmount = parseFloat(expAmount);
        if (isNaN(numericAmount) || numericAmount <= 0) {
          setErrorMsg('Please enter a valid expense amount.');
          return;
        }
        await addExpense({
          category: expCategory,
          title: expTitle.trim(),
          amount: numericAmount,
          date: expDate || todayStr,
          receipt_number: expReceipt.trim() || undefined,
          notes: expNotes.trim() || undefined,
        });
        setSuccessMsg(`Expense "${expTitle.trim()}" of ${formatCurrency(numericAmount)} recorded!`);
        setExpTitle('');
        setExpAmount('');
        setExpReceipt('');
        setExpNotes('');
      } else if (recordType === 'worker') {
        if (!workerName.trim()) {
          setErrorMsg('Worker full name is required.');
          return;
        }
        if (!workerEmail.trim()) {
          setErrorMsg('Staff email address is required for system login.');
          return;
        }
        if (!workerPassword.trim()) {
          setErrorMsg('Assigned login password is required.');
          return;
        }
        const usernameResolved = workerUsername.trim() || workerEmail.trim().split('@')[0];
        await addWorker({
          full_name: workerName.trim(),
          username: usernameResolved,
          phone: workerPhone.trim() || '—',
          location: workerLocation.trim() || 'Main Farm',
          role: workerRole,
          email: workerEmail.trim(),
          password: workerPassword.trim(),
        });
        setSuccessMsg(`Team member ${workerName.trim()} added with username @${usernameResolved} and role ${workerRole}!`);
        setWorkerName('');
        setWorkerUsername('');
        setWorkerPhone('');
        setWorkerLocation('');
        setWorkerEmail('');
        setWorkerPassword('password123');
        setWorkerRole('Staff');
      } else if (recordType === 'milk') {
        if (!milkGoatId.trim()) {
          setErrorMsg('Goat Tag ID is required.');
          return;
        }
        const cleanMilkTag = milkGoatId.trim().toUpperCase();
        const milkGoat = goats.find(
          g => (g.tag_number || '').trim().toUpperCase() === cleanMilkTag || g.id === cleanMilkTag
        );
        if (
          isIdentifierSoldOrDead(cleanMilkTag, soldOrDeadIds) ||
          (milkGoat && (isGoatStatusExited(milkGoat.status, milkGoat.death_date) || isIdentifierSoldOrDead(milkGoat.tag_number, soldOrDeadIds) || isIdentifierSoldOrDead(milkGoat.id, soldOrDeadIds)))
        ) {
          setErrorMsg(`Cannot log milk yield: Goat ${cleanMilkTag} is marked as Sold or Deceased.`);
          return;
        }
        const mYield = parseFloat(morningLiters) || 0;
        const eYield = parseFloat(eveningLiters) || 0;
        await addMilk({
          goat_id: cleanMilkTag,
          date: milkDate,
          morning_liters: mYield,
          evening_liters: eYield,
          total_liters: +(mYield + eYield).toFixed(2),
        });
        setSuccessMsg(`Milk record of ${(mYield + eYield).toFixed(2)}L logged!`);
        setMilkGoatId('');
      }

        showToast(`New ${recordType} record saved successfully!`, 'success');
      }, `Adding ${recordType.replace(/_/g, ' ')}...`, 'Updating farm database and ledger safely');
      onClose();
      setSuccessMsg('');
    } catch (err: any) {
      setErrorMsg(err.message || 'Error adding record');
      showToast(err.message || 'Error adding record', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg border border-white overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white bg-emerald-50/75">
          <div>
            <h3 className="text-lg font-bold text-[#0F241D]">Add New Farm Record</h3>
            <p className="text-xs text-emerald-800/75">Record livestock, breeding, health, milk yield, or staff</p>
          </div>
          <button
            id="btn-close-modal"
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Record Type Selector */}
        <div className="px-6 pt-4">
          <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-2">
            Record Type
          </label>
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-1 p-1 bg-emerald-50/70 border border-white rounded-xl">
            {(
              [
                { type: 'goat' as RecordType, label: 'Goat', icon: '📋' },
                { type: 'breeding' as RecordType, label: 'Breed', icon: '🧬' },
                { type: 'health' as RecordType, label: 'Health', icon: '💊' },
                { type: 'milk' as RecordType, label: 'Milk', icon: '🥛' },
                { type: 'sale' as RecordType, label: 'Sale', icon: '💰' },
                { type: 'expense' as RecordType, label: 'Expense', icon: '💸' },
                ...(activeRole === 'Owner' ? [{ type: 'worker' as RecordType, label: 'Staff', icon: '👷' }] : []),
              ]
            ).map(item => (
              <button
                key={item.type}
                type="button"
                id={`btn-select-type-${item.type}`}
                onClick={() => {
                  setRecordType(item.type);
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`flex flex-col items-center py-1.5 px-1 rounded-lg text-xs font-medium transition-all ${
                  recordType === item.type
                    ? 'bg-emerald-600 text-white font-bold shadow-xs'
                    : 'text-stone-700 hover:text-black hover:bg-stone-100'
                }`}
              >
                <span className="text-sm">{item.icon}</span>
                <span className="text-[11px] truncate">{item.label}</span>
              </button>
            ))}
          </div>

          {/* Constant Excel Spreadsheet Ingestion Banner */}
          <div className="mt-3 px-3.5 py-2.5 bg-emerald-50/90 border border-white rounded-xl flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-emerald-900 font-medium">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Have spreadsheet logs? Upload Excel (.xlsx)</span>
            </div>
            <button
              type="button"
              id="btn-add-record-open-excel"
              onClick={() => setIsExcelOpen(true)}
              className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg shrink-0 transition-colors shadow-xs text-[11px]"
            >
              Upload Excel File →
            </button>
          </div>
        </div>

        {/* Alerts */}
        {errorMsg && (
          <div className="mx-6 mt-3 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="mx-6 mt-3 p-2.5 bg-emerald-50 border border-white text-emerald-800 text-xs rounded-xl flex items-center gap-1.5 font-medium">
            <Check className="w-4 h-4 text-emerald-600" />
            {successMsg}
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="px-6 py-4 space-y-4 overflow-y-auto flex-1">
          {/* TYPE: GOAT */}
          {recordType === 'goat' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Tag Number (Unique Ear ID) *
                  </label>
                  <input
                    id="input-goat-tag"
                    type="text"
                    placeholder="Enter ear tag number..."
                    value={goatTag}
                    onChange={e => setGoatTag(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Goat Name (Optional)
                  </label>
                  <input
                    id="input-goat-name"
                    type="text"
                    placeholder="e.g. Bella, Apollo"
                    value={goatName}
                    onChange={e => setGoatName(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Breed *
                  </label>
                  <input
                    id="input-goat-breed"
                    type="text"
                    placeholder="Boer, Galla, Saanen..."
                    value={goatBreed}
                    onChange={e => setGoatBreed(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Gender *
                  </label>
                  <select
                    id="select-goat-gender"
                    value={goatGender}
                    onChange={e => setGoatGender(e.target.value as 'Male' | 'Female')}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 bg-white"
                  >
                    <option value="Female">Female (Doe)</option>
                    <option value="Male">Male (Buck)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Initial Status *
                  </label>
                  <select
                    id="select-goat-status"
                    value={goatStatus}
                    onChange={e => setGoatStatus(e.target.value as 'Active' | 'Quarantine')}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-stone-400 bg-white"
                  >
                    <option value="Active">Active (No Quarantine)</option>
                    <option value="Quarantine">30-Day Quarantine</option>
                  </select>
                </div>
              </div>

              {/* Herd Group Selector */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Assign Herd Group *
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(['A', 'B', 'C', 'D'] as const).map(grp => (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setGoatGroup(grp)}
                      className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 cursor-pointer ${
                        goatGroup === grp
                          ? grp === 'A'
                            ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                            : grp === 'B'
                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                            : grp === 'C'
                            ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                            : 'bg-emerald-600 text-white border-transparent shadow-xs'
                          : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border-stone-200'
                      }`}
                    >
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold ${
                        goatGroup === grp ? 'bg-white/20 text-white' : 'bg-stone-200 text-stone-700'
                      }`}>
                        {grp}
                      </span>
                      <span>Group {grp}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Acquisition: Seller Name and Buying Price */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Seller / Breeder Name
                  </label>
                  <input
                    id="input-goat-seller"
                    type="text"
                    placeholder="e.g. Samuel Kiprop"
                    value={goatSeller}
                    onChange={e => setGoatSeller(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Buying Price ({currency})
                  </label>
                  <input
                    id="input-goat-price"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={goatPrice}
                    onChange={e => setGoatPrice(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 bg-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Date of Birth
                  </label>
                  <input
                    id="input-goat-dob"
                    type="date"
                    value={goatDob}
                    onChange={e => setGoatDob(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Current Weight ({weightUnit})
                  </label>
                  <input
                    id="input-goat-weight"
                    type="number"
                    step="0.1"
                    min="0.1"
                    placeholder="e.g. 28.5"
                    value={goatWeight}
                    onChange={e => setGoatWeight(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>
            </>
          )}

          {/* TYPE: KID (YOUNG STOCK / NURSERY) */}
          {recordType === 'kid_growth' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Kid Ear Tag *
                  </label>
                  <input
                    id="input-kid-tag"
                    type="text"
                    placeholder="e.g. KD-105"
                    value={kidTag}
                    onChange={e => setKidTag(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Kid Name (Optional)
                  </label>
                  <input
                    id="input-kid-name"
                    type="text"
                    placeholder="e.g. Pip, Daisy"
                    value={kidName}
                    onChange={e => setKidName(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Breed *
                  </label>
                  <input
                    id="input-kid-breed"
                    type="text"
                    placeholder="Boer, Galla..."
                    value={kidBreed}
                    onChange={e => setKidBreed(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Gender *
                  </label>
                  <select
                    id="select-kid-gender"
                    value={kidGender}
                    onChange={e => setKidGender(e.target.value as any)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 bg-white"
                  >
                    <option value="Male">Male (Buckling)</option>
                    <option value="Female">Female (Doeling)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Nursery Status
                  </label>
                  <select
                    id="select-kid-status"
                    value={kidStatus}
                    onChange={e => setKidStatus(e.target.value as any)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 bg-white"
                  >
                    <option value="Nursing">Nursing (Creep / Milk)</option>
                    <option value="Weaned">Weaned</option>
                    <option value="Retained">Retained (Enroll in Adult Herd)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Date of Birth (DOB) *
                  </label>
                  <input
                    id="input-kid-dob"
                    type="date"
                    value={kidDob}
                    onChange={e => setKidDob(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Birth Weight ({weightUnit}) *
                  </label>
                  <input
                    id="input-kid-birth-weight"
                    type="number"
                    step="0.1"
                    min="0.1"
                    placeholder="e.g. 3.2"
                    value={kidBirthWeight}
                    onChange={e => setKidBirthWeight(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Dam (Mother) Tag
                  </label>
                  <input
                    id="input-kid-dam"
                    type="text"
                    placeholder="Enter Dam ear tag..."
                    value={kidDamTag}
                    onChange={e => setKidDamTag(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Sire (Father) Tag
                  </label>
                  <input
                    id="input-kid-sire"
                    type="text"
                    placeholder="Enter Sire ear tag..."
                    value={kidSireTag}
                    onChange={e => setKidSireTag(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Notes
                  </label>
                  <input
                    id="input-kid-notes"
                    type="text"
                    placeholder="Colostrum received, vigour, twin/single..."
                    value={kidNotes}
                    onChange={e => setKidNotes(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>
            </>
          )}

          {/* TYPE: BREEDING */}
          {recordType === 'breeding' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Female Tag (Dam) *
                  </label>
                  <input
                    id="input-breed-female"
                    type="text"
                    placeholder="Enter Female Doe tag..."
                    value={breedFemale}
                    onChange={e => setBreedFemale(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Male Tag (Sire) *
                  </label>
                  <input
                    id="input-breed-male"
                    type="text"
                    placeholder="Enter Male Buck tag..."
                    value={breedMale}
                    onChange={e => setBreedMale(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Mating Date *
                  </label>
                  <input
                    id="input-breed-mating-date"
                    type="date"
                    value={matingDate}
                    onChange={e => handleMatingOrGestationChange(e.target.value, gestationDays)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Gestation Days (145–155d)
                  </label>
                  <input
                    id="input-breed-gestation"
                    type="number"
                    min={140}
                    max={160}
                    value={gestationDays}
                    onChange={e => handleMatingOrGestationChange(matingDate, e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>

              <div className="p-3 bg-emerald-50 border border-white rounded-xl">
                <label className="block text-xs font-semibold text-emerald-900 mb-0.5">
                  Predicted Kidding Date (Calculated):
                </label>
                <div className="text-sm font-bold text-emerald-800 font-mono">
                  {expectedBirth || 'Select mating date'}
                </div>
              </div>
            </>
          )}

          {/* TYPE: HEALTH */}
          {recordType === 'health' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-stone-700">
                      Goat Tag ID *
                    </label>
                    <span className="text-[11px] text-stone-500 font-medium">
                      {goats.filter(g => !isGoatStatusExited(g.status, g.death_date) && !isIdentifierSoldOrDead(g.tag_number, soldOrDeadIds) && !isIdentifierSoldOrDead(g.id, soldOrDeadIds)).length} on farm
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <select
                      id="select-health-goat-id"
                      value={healthGoatId}
                      onChange={e => setHealthGoatId(e.target.value)}
                      className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono bg-white"
                    >
                      <option value="">-- Choose Goat on Farm or Type Below --</option>
                      {goats.filter(g => !isGoatStatusExited(g.status, g.death_date) && !isIdentifierSoldOrDead(g.tag_number, soldOrDeadIds) && !isIdentifierSoldOrDead(g.id, soldOrDeadIds)).map(g => (
                        <option key={g.id} value={g.tag_number}>
                          {g.tag_number} {g.name ? `(${g.name})` : ''} - {g.breed} ({g.gender})
                        </option>
                      ))}
                    </select>
                    <input
                      id="input-health-goat-id"
                      type="text"
                      placeholder="Or type Goat ear tag number..."
                      value={healthGoatId}
                      onChange={e => setHealthGoatId(e.target.value)}
                      className="w-full px-3 py-2 border border-stone-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Checkup Type
                  </label>
                  <select
                    id="select-checkup-type"
                    value={checkupType}
                    onChange={e => {
                      const val = e.target.value as any;
                      setCheckupType(val);
                      if (val === 'Pregnancy Check') setIsPregnant(true);
                    }}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 bg-white"
                  >
                    <option value="Routine">Routine Inspection</option>
                    <option value="Pregnancy Check">Pregnancy / Ultrasound Check</option>
                    <option value="Vaccination">Vaccination (CD/T, etc.)</option>
                    <option value="Deworming">Deworming Drench</option>
                    <option value="Illness">Illness / Treatment</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Condition / Clinical Observation
                  </label>
                  <input
                    id="input-health-condition"
                    type="text"
                    placeholder="e.g. Good health, or Weak / Fever"
                    value={healthCondition}
                    onChange={e => setHealthCondition(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Health Status *
                  </label>
                  <select
                    id="select-health-status"
                    value={healthStatus}
                    onChange={e => setHealthStatus(e.target.value as any)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 bg-white"
                  >
                    <option value="Healthy">Healthy / Normal</option>
                    <option value="Under Treatment">Under Treatment</option>
                    <option value="Critical">Critical</option>
                    <option value="Recovered">Recovered</option>
                    <option value="Observation">Observation</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Treatment / Medication Administered
                </label>
                <input
                  id="input-health-treatment"
                  type="text"
                  placeholder="e.g. CD/T booster, Albendazole, or Mineral lick"
                  value={healthTreatment}
                  onChange={e => setHealthTreatment(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                />
              </div>

              {/* Pregnancy / Gestation details toggle */}
              <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl space-y-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-stone-800">
                  <input
                    type="checkbox"
                    checked={isPregnant}
                    onChange={e => setIsPregnant(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-stone-400"
                  />
                  <span>Observed Pregnant (Sync to Breeding Predictor)</span>
                </label>

                {isPregnant && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                        Observed Fetal Age (Days)
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={145}
                        value={fetalAgeDays}
                        onChange={e => setFetalAgeDays(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                        Attending Vet / Practitioner
                      </label>
                      <input
                        type="text"
                        placeholder="Dr. Mutua"
                        value={vetName}
                        onChange={e => setVetName(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Checkup Date
                </label>
                <input
                  id="input-health-date"
                  type="date"
                  value={healthDate}
                  onChange={e => setHealthDate(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                />
              </div>
            </>
          )}

          {/* TYPE: MILK */}
          {recordType === 'milk' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Goat Tag ID (Lactating Doe) *
                  </label>
                  <input
                    id="input-milk-goat-id"
                    type="text"
                    placeholder="Enter lactating Doe tag..."
                    value={milkGoatId}
                    onChange={e => setMilkGoatId(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Date *
                  </label>
                  <input
                    id="input-milk-date"
                    type="date"
                    value={milkDate}
                    onChange={e => setMilkDate(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Morning Yield (Liters)
                  </label>
                  <input
                    id="input-milk-morning"
                    type="number"
                    step="0.1"
                    min="0"
                    value={morningLiters}
                    onChange={e => setMorningLiters(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Evening Yield (Liters)
                  </label>
                  <input
                    id="input-milk-evening"
                    type="number"
                    step="0.1"
                    min="0"
                    value={eveningLiters}
                    onChange={e => setEveningLiters(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>

              <div className="p-3 bg-emerald-50 border border-white rounded-xl flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-900">Total Daily Production:</span>
                <span className="text-base font-bold text-emerald-800 font-mono">
                  {((parseFloat(morningLiters) || 0) + (parseFloat(eveningLiters) || 0)).toFixed(2)} Liters
                </span>
              </div>
            </>
          )}

          {/* TYPE: SALE */}
          {recordType === 'sale' && (
            <>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-stone-700">
                    Add Goat / Kid *
                  </label>
                  <span className="text-[11px] text-stone-500">
                    {goats.filter(g => !isGoatStatusExited(g.status, g.death_date) && !isIdentifierSoldOrDead(g.tag_number, soldOrDeadIds) && !isIdentifierSoldOrDead(g.id, soldOrDeadIds)).length +
                      nurseryKidsForSale.filter(k => k.status !== 'Sold' && k.status !== 'Dead').length}{' '}
                    available
                  </span>
                </div>

                {goats.length === 0 && nurseryKidsForSale.length === 0 ? (
                  <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                    No goats or kids currently registered.
                  </div>
                ) : (
                  <select
                    id="select-sale-goat-id"
                    value=""
                    onChange={e => handleAddSaleAnimal(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600 bg-white"
                  >
                    <option value="">
                      {saleItems.length > 0 ? '+ Add another Goat or Kid...' : '-- Select Goat or Kid --'}
                    </option>
                    {goats.length > 0 && (
                      <optgroup label="Goats">
                        {goats.map(g => {
                          const exited = isGoatStatusExited(g.status, g.death_date) || isIdentifierSoldOrDead(g.tag_number, soldOrDeadIds) || isIdentifierSoldOrDead(g.id, soldOrDeadIds);
                          const alreadyPicked = saleItems.some(i => i.tag.replace(/^#+/, '').toUpperCase() === g.tag_number.replace(/^#+/, '').toUpperCase());
                          return (
                            <option
                              key={`g-${g.id}`}
                              value={g.tag_number}
                              disabled={exited || alreadyPicked}
                            >
                              {g.tag_number}{g.name ? ` (${g.name})` : ''} - {g.breed}
                              {alreadyPicked ? ' [Added]' : g.status === 'Sold' ? ' [Sold]' : exited ? ' [Deceased / Sold]' : ''}
                            </option>
                          );
                        })}
                      </optgroup>
                    )}
                    {nurseryKidsForSale.length > 0 && (
                      <optgroup label="Kids">
                        {nurseryKidsForSale.map(k => {
                          const exited = k.status === 'Sold' || k.status === 'Dead' || isIdentifierSoldOrDead(k.kid_tag, soldOrDeadIds) || isIdentifierSoldOrDead(k.id, soldOrDeadIds);
                          const alreadyPicked = saleItems.some(i => i.tag.replace(/^#+/, '').toUpperCase() === (k.kid_tag || '').replace(/^#+/, '').toUpperCase());
                          return (
                            <option
                              key={`k-${k.id}`}
                              value={k.kid_tag}
                              disabled={exited || alreadyPicked}
                            >
                              {k.kid_tag}{k.kid_name ? ` (${k.kid_name})` : ''} - {k.breed} [Kid]
                              {alreadyPicked ? ' [Added]' : k.status === 'Sold' ? ' [Sold]' : exited ? ' [Deceased / Sold]' : ''}
                            </option>
                          );
                        })}
                      </optgroup>
                    )}
                  </select>
                )}
              </div>

              {saleItems.length > 0 && (
                <div className="border border-stone-200 rounded-lg overflow-hidden">
                  <div className="grid grid-cols-12 gap-2 px-2.5 py-1.5 bg-stone-50 border-b border-stone-200 text-[10px] font-semibold uppercase tracking-wide text-stone-500">
                    <div className="col-span-5">Animal</div>
                    <div className="col-span-3">Buying</div>
                    <div className="col-span-3">Sale Price *</div>
                    <div className="col-span-1" />
                  </div>
                  <div className="max-h-40 overflow-y-auto divide-y divide-stone-100">
                    {saleItems.map(item => (
                      <div key={item.key} className="grid grid-cols-12 gap-2 px-2.5 py-1.5 items-center">
                        <div className="col-span-5 text-xs font-medium text-stone-800 truncate" title={item.label}>
                          {item.label}
                        </div>
                        <div className="col-span-3">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0"
                            value={item.buyingPrice}
                            onChange={e => {
                              const val = e.target.value;
                              setSaleItems(prev => prev.map(r => (r.key === item.key ? { ...r, buyingPrice: val } : r)));
                            }}
                            className="w-full px-2 py-1 text-xs bg-white border border-stone-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-600"
                          />
                        </div>
                        <div className="col-span-3">
                          <input
                            type="number"
                            step="0.01"
                            min="1"
                            required
                            placeholder="0"
                            value={item.salePrice}
                            onChange={e => {
                              const val = e.target.value;
                              setSaleItems(prev => prev.map(r => (r.key === item.key ? { ...r, salePrice: val } : r)));
                            }}
                            className="w-full px-2 py-1 text-xs bg-white border border-stone-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-600"
                          />
                        </div>
                        <div className="col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => setSaleItems(prev => prev.filter(r => r.key !== item.key))}
                            className="text-stone-400 hover:text-rose-600 text-sm leading-none p-1 cursor-pointer"
                            title="Remove"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  {(() => {
                    const totalS = saleItems.reduce((s, r) => s + (parseFloat(r.salePrice) || 0), 0);
                    const totalB = saleItems.reduce((s, r) => s + (parseFloat(r.buyingPrice) || 0), 0);
                    const net = totalS - totalB;
                    return (
                      <div className="px-2.5 py-1.5 bg-emerald-50/80 border-t border-emerald-200/70 flex items-center justify-between text-[11px]">
                        <span className="font-medium text-emerald-900">
                          {saleItems.length} item{saleItems.length === 1 ? '' : 's'} • Total: <span className="font-bold">{formatCurrency(totalS)}</span>
                        </span>
                        {totalS > 0 && (
                          <span className={`font-semibold ${net >= 0 ? 'text-emerald-800' : 'text-rose-700'}`}>
                            {net >= 0 ? `+${formatCurrency(net)}` : formatCurrency(net)}
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Buyer Name *
                  </label>
                  <input
                    id="input-sale-buyer"
                    type="text"
                    placeholder="Buyer name"
                    value={saleBuyer}
                    onChange={e => setSaleBuyer(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Sale Date
                  </label>
                  <input
                    id="input-sale-date"
                    type="date"
                    value={saleDate}
                    onChange={e => setSaleDate(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                  />
                </div>
              </div>
            </>
          )}

          {/* TYPE: EXPENSE */}
          {recordType === 'expense' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Expense Category *
                  </label>
                  <select
                    id="select-expense-category"
                    value={expCategory}
                    onChange={e => setExpCategory(e.target.value as ExpenseCategory)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 bg-white"
                  >
                    <option value="Feed">🌾 Feed & Nutrition</option>
                    <option value="Vet">🩺 Veterinary & Health</option>
                    <option value="Equipment">🔧 Equipment & Hardware</option>
                    <option value="Labor">👷 Farm Labor</option>
                    <option value="Other">🏷️ Other Operating Cost</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Amount (Ksh) *
                  </label>
                  <input
                    id="input-expense-amount"
                    type="number"
                    min="1"
                    placeholder="e.g. 8500"
                    value={expAmount}
                    onChange={e => setExpAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Description / Item Title *
                </label>
                <input
                  id="input-expense-title"
                  type="text"
                  placeholder="e.g. High-protein dairy meal & mineral blocks"
                  value={expTitle}
                  onChange={e => setExpTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Expense Date *
                  </label>
                  <input
                    id="input-expense-date"
                    type="date"
                    value={expDate}
                    onChange={e => setExpDate(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Receipt / Voucher #
                  </label>
                  <input
                    id="input-expense-receipt"
                    type="text"
                    placeholder="e.g. REC-2026-904"
                    value={expReceipt}
                    onChange={e => setExpReceipt(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Notes / Supplier Details
                </label>
                <input
                  id="input-expense-notes"
                  type="text"
                  placeholder="e.g. Purchased from Rift Valley Agrovet, Nakuru"
                  value={expNotes}
                  onChange={e => setExpNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                />
              </div>
            </>
          )}

          {/* TYPE: WORKER */}
          {recordType === 'worker' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Full Name *
                </label>
                <input
                  id="input-worker-name"
                  type="text"
                  placeholder="e.g. Samuel Kipchoge"
                  value={workerName}
                  onChange={e => setWorkerName(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  System Role (RBAC) *
                </label>
                <select
                  id="select-worker-role"
                  value={workerRole}
                  onChange={e => setWorkerRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                >
                  <option value="Staff">Staff — Daily chores, deworming, kids nursery, mating logs, stock usage, machine &amp; sick reports</option>
                  <option value="Vet">Veterinarian (Vet) — Clinical triage, vaccines, FAMACHA, ultrasound, death certification &amp; pharmacy</option>
                  <option value="Owner">Owner — Administrator with full system access &amp; role assignment</option>
                </select>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
                  Controls appropriate privileges based on each user&apos;s farm responsibilities.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Phone Number
                  </label>
                  <input
                    id="input-worker-phone"
                    type="text"
                    placeholder="+254 7..."
                    value={workerPhone}
                    onChange={e => setWorkerPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Assigned Barn / Area
                  </label>
                  <input
                    id="input-worker-location"
                    type="text"
                    placeholder="Maternity Pen, Pasture..."
                    value={workerLocation}
                    onChange={e => setWorkerLocation(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Staff Username *
                  </label>
                  <input
                    id="input-worker-username"
                    type="text"
                    placeholder="e.g. samuel"
                    value={workerUsername}
                    onChange={e => setWorkerUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Email Address *
                  </label>
                  <input
                    id="input-worker-email"
                    type="email"
                    placeholder="e.g. samuel@farm.com"
                    value={workerEmail}
                    onChange={e => setWorkerEmail(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Assign Login Password *
                </label>
                <input
                  id="input-worker-password"
                  type="text"
                  placeholder="e.g. password123"
                  value={workerPassword}
                  onChange={e => setWorkerPassword(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
                />
                <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
                  This password is provided on the admin account and will be used by the staff member to sign in.
                </p>
              </div>
            </>
          )}

          {/* Submit Action */}
          <div className="pt-3 border-t border-stone-200 flex items-center justify-between gap-3">
            {recordType === 'sale' ? (
              <label className="flex items-center gap-1.5 text-xs font-medium text-stone-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoGenerateInvoice}
                  onChange={e => setAutoGenerateInvoice(e.target.checked)}
                  className="rounded border-stone-300 text-emerald-700 focus:ring-emerald-500"
                />
                <span>Generate invoice</span>
              </label>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 text-xs font-semibold text-stone-600 hover:text-stone-900 rounded-lg transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <ButtonLoader
                id="btn-submit-record"
                type="submit"
                isLoading={isSubmitting}
                loadingText="Saving Record..."
                className="px-5 py-2 bg-[#0F6E56] hover:bg-[#085041] text-white font-semibold text-xs rounded-lg shadow-xs cursor-pointer"
              >
                Save Record
              </ButtonLoader>
            </div>
          </div>
        </form>
      </div>

      {/* Embedded Excel Import Modal for constant access */}
      <ExcelImportModal
        isOpen={isExcelOpen}
        onClose={() => setIsExcelOpen(false)}
        defaultCategory={
          recordType === 'breeding'
            ? 'breeding'
            : recordType === 'health'
            ? 'health'
            : recordType === 'milk'
            ? 'milk'
            : 'goats'
        }
      />

      {/* Sales Invoice Preview & PDF Modal */}
      <SalesInvoiceModal
        isOpen={createdInvoiceSales.length > 0}
        onClose={() => setCreatedInvoiceSales([])}
        sales={createdInvoiceSales}
        goats={goats}
        kids={kidGrowthRecords}
      />
    </div>
  );
};
