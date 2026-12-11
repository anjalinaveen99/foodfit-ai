import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { api } from '@/services/api';
import { C } from '@/constants/theme';

// These are suggestions, not a complete clinical taxonomy.
// New custom entries can be saved but require verified backend rules for assessment.
const CONDITIONS = [
  'Diabetes', 'Hypothyroidism', 'Celiac Disease / Gluten Restriction',
  'Hypertension', 'High cholesterol', 'Chronic kidney disease',
  'GERD', 'Lactose intolerance', 'Irritable bowel syndrome',
];
const ALLERGIES = [
  'Milk', 'Egg', 'Peanut', 'Tree Nuts', 'Soy', 'Wheat',
  'Fish', 'Shellfish', 'Sesame',
];
const DIETARY_PREFERENCES = [
  'Vegetarian', 'Vegan', 'Halal', 'Kosher', 'Gluten-free', 'Dairy-free',
];

type ChoiceSectionProps = {
  title: string;
  hint: string;
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
  customPlaceholder: string;
};

function splitCommaSeparated(text: string): string[] {
  return text.split(',').map(value => value.trim()).filter(Boolean);
}

function addUnique(values: string[], value: string): string[] {
  const trimmed = value.trim();
  if (!trimmed || values.some(item => item.toLowerCase() === trimmed.toLowerCase())) {
    return values;
  }
  return [...values, trimmed];
}

function ChoiceSection({
  title, hint, options, selected, onChange, customPlaceholder,
}: ChoiceSectionProps) {
  const [search, setSearch] = useState('');
  const [custom, setCustom] = useState('');
  const filtered = options.filter(value =>
    value.toLowerCase().includes(search.trim().toLowerCase())
  );
  const customValues = selected.filter(value =>
    !options.some(option => option.toLowerCase() === value.toLowerCase())
  );

  function toggle(value: string) {
    onChange(selected.includes(value)
      ? selected.filter(item => item !== value)
      : [...selected, value]);
  }

  function addCustom() {
    const next = addUnique(selected, custom);
    onChange(next);
    setCustom('');
  }

  return (
    <View style={s.card}>
      <Text style={s.sectionTitle} accessibilityRole="header">{title}</Text>
      <Text style={s.help}>{hint}</Text>
      <Text style={s.fieldLabel}>Search {title.toLowerCase()}</Text>
      <TextInput
        style={s.input}
        value={search}
        onChangeText={setSearch}
        placeholder={`Search ${title.toLowerCase()}`}
        placeholderTextColor={C.muted}
        accessibilityLabel={`Search ${title.toLowerCase()}`}
      />
      <View style={s.chips}>
        {filtered.map(value => {
          const checked = selected.includes(value);
          return (
            <Pressable
              key={value}
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              accessibilityLabel={value}
              onPress={() => toggle(value)}
              style={[s.chip, checked && s.chipSelected]}
            >
              <Text style={s.chipText}>{checked ? '✓ ' : '+ '}{value}</Text>
            </Pressable>
          );
        })}
        {filtered.length === 0 && <Text style={s.help}>No preset matches. Add a custom entry below.</Text>}
      </View>
      <Text style={s.fieldLabel}>Add a custom entry</Text>
      <View style={s.addRow}>
        <TextInput
          style={[s.input, s.addInput]}
          value={custom}
          onChangeText={setCustom}
          placeholder={customPlaceholder}
          placeholderTextColor={C.muted}
          accessibilityLabel={`Custom ${title.toLowerCase()} entry`}
          maxLength={100}
          onSubmitEditing={addCustom}
          returnKeyType="done"
        />
        <Pressable
          onPress={addCustom}
          disabled={!custom.trim()}
          accessibilityRole="button"
          accessibilityLabel={`Add ${title.toLowerCase()} entry`}
          accessibilityState={{ disabled: !custom.trim() }}
          style={[s.addButton, !custom.trim() && s.disabled]}
        >
          <Text style={s.addButtonText}>Add</Text>
        </Pressable>
      </View>
      {customValues.length > 0 && (
        <>
          <Text style={s.fieldLabel}>Your custom entries (tap to remove)</Text>
          <View style={s.chips}>
            {customValues.map(value => (
              <Pressable
                key={value}
                style={s.chipSelected}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${value}`}
                onPress={() => toggle(value)}
              >
                <Text style={s.chipText}>{value} ×</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const NUTRITION_OPTIONS = [
  { label: 'Sugar', key: 'sugar', unit: 'g' },
  { label: 'Sodium', key: 'sodium', unit: 'mg' },
  { label: 'Carbohydrates', key: 'carbohydrates', unit: 'g' },
  { label: 'Calories', key: 'calories', unit: 'kcal' },
  { label: 'Total fat', key: 'fat', unit: 'g' },
  { label: 'Saturated fat', key: 'saturated fat', unit: 'g' },
  { label: 'Trans fat', key: 'trans fat', unit: 'g' },
  { label: 'Protein', key: 'protein', unit: 'g' },
  { label: 'Fiber', key: 'fiber', unit: 'g' },
  { label: 'Potassium', key: 'potassium', unit: 'mg' },
  { label: 'Phosphorus', key: 'phosphorus', unit: 'mg' },
];

type NutritionGoal = { nutrient: string; unit: string; basis: string; min?: number | null; max?: number | null };

function NutritionEditor({ values, onChange, onDraftChange }: {
  values: NutritionGoal[]; onChange: (next: NutritionGoal[]) => void;
  onDraftChange: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [nutrient, setNutrient] = useState<string | null>(null);
  const [kind, setKind] = useState<'min' | 'max' | null>(null);
  const [basis, setBasis] = useState<'serving' | '100g' | null>(null);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const option = NUTRITION_OPTIONS.find(x => x.key === nutrient);
  function reset(next: boolean) {
    setOpen(next); onDraftChange(next); setNutrient(null); setKind(null);
    setBasis(null); setAmount(''); setError(''); setEditing(null);
  }
  function add() {
    const n = Number(amount);
    if (!option || !kind || !basis || !/^\d+(\.\d+)?$/.test(amount.trim()) || !Number.isFinite(n) || n < 0) {
      setError('Choose all options and enter a valid amount.'); return;
    }
    const others = values.filter((_, i) => i !== editing);
    const related = others.filter(x => x.nutrient === nutrient && x.basis === basis);
    if (related.some(x => x[kind] != null)) { setError('This goal already exists. Edit or remove it first.'); return; }
    if (related.some(x => kind === 'max' ? x.min != null && x.min > n : x.max != null && x.max < n)) {
      setError('Minimum cannot be greater than maximum.'); return;
    }
    if (others.length >= 30) { setError('You can save up to 30 goals.'); return; }
    const item = { nutrient: option.key, unit: option.unit, basis, [kind]: n };
    onChange(editing === null ? [...values, item] : values.map((x,i) => i === editing ? item : x)); reset(false);
  }
  function chip(label: string, checked: boolean, action: () => void) {
    return <Pressable key={label} accessibilityRole="checkbox" accessibilityState={{checked}} onPress={action} style={[s.chip, checked && s.chipSelected]}><Text style={s.chipText}>{checked ? '✓ ' : '+ '}{label}</Text></Pressable>;
  }
  return <View style={s.card}>
    <Text style={s.sectionTitle}>Personal Nutrition Goals</Text>
    <Text style={s.help}>Optional. Set your own or clinician-recommended goals.</Text>
    {!values.length && <Text style={s.help}>No goals added.</Text>}
    {values.map((g,i) => <View key={i} style={s.goalRow}>
      <Text style={s.chipText}>{NUTRITION_OPTIONS.find(x => x.key === g.nutrient)?.label || g.nutrient}: {g.min != null ? `Minimum ${g.min}` : ''}{g.min != null && g.max != null ? ' / ' : ''}{g.max != null ? `Maximum ${g.max}` : ''} {g.unit} {g.basis === 'serving' ? 'per serving' : 'per 100 g/ml'}</Text>
      {!open && <View style={s.chips}>
        {(g.min == null || g.max == null) && <Pressable style={s.chip} onPress={() => { reset(true); setEditing(i); setNutrient(g.nutrient); setKind(g.min != null ? 'min' : 'max'); setBasis(g.basis === 'serving' ? 'serving' : '100g'); setAmount(String(g.min ?? g.max ?? '')); }}><Text style={s.chipText}>Edit</Text></Pressable>}
        <Pressable style={s.chip} accessibilityLabel={`Remove ${g.nutrient} goal`} onPress={() => onChange(values.filter((_,j) => i !== j))}><Text style={s.chipText}>Remove</Text></Pressable>
      </View>}
    </View>)}
    {chip(open ? 'Cancel goal' : 'Add a nutrition goal', open, () => reset(!open))}
    {open && <>
      <Text style={s.fieldLabel}>Nutrient</Text><View style={s.chips}>{NUTRITION_OPTIONS.map(x => chip(x.label, nutrient === x.key, () => {setNutrient(nutrient === x.key ? null : x.key); setAmount('');}))}</View>
      <Text style={s.fieldLabel}>Goal type</Text><View style={s.chips}>{chip('Maximum limit', kind === 'max', () => setKind(kind === 'max' ? null : 'max'))}{chip('Minimum target', kind === 'min', () => setKind(kind === 'min' ? null : 'min'))}</View>
      <Text style={s.fieldLabel}>Measurement</Text><View style={s.chips}>{chip('Per serving', basis === 'serving', () => setBasis(basis === 'serving' ? null : 'serving'))}{chip('Per 100 g/ml', basis === '100g', () => setBasis(basis === '100g' ? null : '100g'))}</View>
      <Text style={s.fieldLabel}>Amount {option ? `(${option.unit})` : ''}</Text>
      <TextInput style={s.input} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="Enter amount" accessibilityLabel="Goal amount" />
      {!!error && <Text style={s.error} accessibilityRole="alert">{error}</Text>}
      <Pressable style={s.addButton} onPress={add}><Text style={s.addButtonText}>{editing === null ? 'Add Goal' : 'Save Goal'}</Text></Pressable>
    </>}
    <Text style={s.help}>No medical limits are assigned automatically.</Text>
  </View>;
}

export default function Profile() {
  const [conditions, setConditions] = useState<string[]>([]);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [preferences, setPreferences] = useState<string[]>([]);
  const [medications, setMedications] = useState('');
  const [restrictions, setRestrictions] = useState('');
  const [customLimits, setCustomLimits] = useState<NutritionGoal[]>([]);
  const [goalDraft, setGoalDraft] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    api.profile()
      .then((p: any) => {
        if (!active) return;
        setConditions(p.conditions || []);
        setAllergies(p.allergies || []);
        setPreferences(p.dietary_preferences || []);
        setMedications((p.medications || []).join(', '));
        setRestrictions((p.doctor_restrictions || []).join(', '));
        setCustomLimits(p.custom_limits || []);
        setConsent(!!p.consent_accepted);
      })
      .catch((error: unknown) => {
        if (active) { setLoadFailed(true); setMessage(`Could not load saved profile: ${error instanceof Error ? error.message : 'Please try again.'}`); }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function save() {
    if (saving || loading || loadFailed) return;
    if (goalDraft) { setMessage('Add or cancel your unfinished nutrition goal first.'); return; }
    if (!consent) {
      setMessage('Please accept the health-information consent before saving.');
      return;
    }
    try {
      setSaving(true);
      setMessage('');
      await api.saveProfile({
        conditions,
        allergies,
        medications: splitCommaSeparated(medications),
        dietary_preferences: preferences,
        doctor_restrictions: splitCommaSeparated(restrictions),
        custom_limits: customLimits,
        consent_accepted: true,
        consent_version: '1.0',
      });
      router.push('/scan');
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : 'Could not save profile. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      <View style={s.wrap}>
        <Text style={s.heading} accessibilityRole="header">Your personalized profile</Text>
        <Text style={s.intro}>Choose only information you want FoodFit AI to use for personalized food-label education.</Text>
        {loading ? (
          <ActivityIndicator color={C.green} size="large" style={{ marginTop: 36 }} />
        ) : (
          <>
            <ChoiceSection title="Health conditions" hint="Choose from common examples or add your own condition."
              options={CONDITIONS} selected={conditions} onChange={setConditions}
              customPlaceholder="e.g. Another diagnosed condition" />
            <ChoiceSection title="Food allergies" hint="Choose known food allergies. Intolerances should not be recorded as allergies."
              options={ALLERGIES} selected={allergies} onChange={setAllergies}
              customPlaceholder="e.g. Mustard" />
            <ChoiceSection title="Dietary preferences" hint="Optional food preferences; not equivalent to medical restrictions."
              options={DIETARY_PREFERENCES} selected={preferences} onChange={setPreferences}
              customPlaceholder="e.g. Another preference" />
            <NutritionEditor values={customLimits} onChange={setCustomLimits} onDraftChange={setGoalDraft} />
            <View style={s.card}>
              <Text style={s.sectionTitle} accessibilityRole="header">Medications</Text>
              <Text style={s.help}>Separate multiple medication names with commas.</Text>
              <Text style={s.fieldLabel}>Medication names</Text>
              <TextInput style={s.input} value={medications} onChangeText={setMedications}
                placeholder="e.g. Levothyroxine" placeholderTextColor={C.muted}
                accessibilityLabel="Medications, comma separated" />
            </View>
            <View style={s.card}>
              <Text style={s.sectionTitle} accessibilityRole="header">Doctor / personal restrictions</Text>
              <Text style={s.help}>Separate multiple restrictions with commas.</Text>
              <Text style={s.fieldLabel}>Restrictions</Text>
              <TextInput style={[s.input, s.multiline]} value={restrictions} onChangeText={setRestrictions}
                multiline placeholder="e.g. Limit added sugar" placeholderTextColor={C.muted}
                accessibilityLabel="Doctor or personal restrictions" />
              <Text style={s.help}>Use Personal Nutrition Goals above for numeric limits.</Text>
            </View>
            <View style={s.card}>
              <Text style={s.sectionTitle} accessibilityRole="header">Health information consent</Text>
              <Text style={s.help}>FoodFit AI uses the information you provide for personalized educational food-label analysis. It does not diagnose or treat medical conditions.</Text>
              <Pressable style={s.consentRow} accessibilityRole="checkbox"
                accessibilityState={{ checked: consent }}
                accessibilityLabel="I consent to the collection and use of the health and dietary information I provide"
                onPress={() => setConsent(value => !value)}>
                <View style={[s.checkbox, consent && s.checkboxSelected]}>
                  <Text style={{ color: consent ? '#FFFFFF' : C.ink, fontWeight: '900' }}>{consent ? '✓' : ''}</Text>
                </View>
                <Text style={s.consentText}>I acknowledge and consent to the collection and use of my health and dietary information for the purposes described above.</Text>
              </Pressable>
            </View>
            <Text style={s.notice}>Custom entries are saved, but they may not yet be covered by verified assessment rules. An unassessed entry must not be interpreted as safe.</Text>
            {!!message && <Text style={s.error} accessibilityRole="alert">{message}</Text>}
            <Pressable onPress={save} disabled={saving || !consent || loadFailed}
              accessibilityRole="button" accessibilityState={{ disabled: saving || !consent || loadFailed }}
              style={[s.saveButton, (saving || !consent || loadFailed) && s.disabled]}>
              <Text style={s.saveText}>{saving ? 'Saving…' : 'Save Profile & Continue'}</Text>
            </Pressable>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { backgroundColor: 'transparent', minHeight: '100%', padding: 24 },
  wrap: { width: '100%', maxWidth: 850, alignSelf: 'center', paddingBottom: 40 },
  heading: { fontSize: 34, fontWeight: '800', color: C.ink, marginTop: 12 },
  intro: { fontSize: 16, lineHeight: 25, color: C.muted, marginTop: 10, marginBottom: 10 },
  card: { backgroundColor: C.card, padding: 24, borderRadius: 18, marginTop: 16, gap: 12 },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: C.ink },
  help: { fontSize: 14, lineHeight: 22, color: C.muted },
  fieldLabel: { fontSize: 14, fontWeight: '700', color: C.ink, marginTop: 4 },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: C.ink, minHeight: 48, backgroundColor: C.card },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: { borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, paddingVertical: 12, minHeight: 44, justifyContent: 'center', borderRadius: 12, backgroundColor: C.card },
  chipSelected: { borderWidth: 2, borderColor: C.green, backgroundColor: C.greenSoft, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 11, minHeight: 44, justifyContent: 'center' },
  chipText: { color: C.ink, fontSize: 14, fontWeight: '700' },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  addInput: { flex: 1, minWidth: 160 },
  addButton: { backgroundColor: C.green, borderRadius: 12, paddingHorizontal: 20, minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  addButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  consentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 10, minHeight: 48 },
  checkbox: { height: 26, width: 26, borderRadius: 6, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  checkboxSelected: { backgroundColor: C.green, borderColor: C.green },
  consentText: { flex: 1, color: C.ink, fontSize: 14, lineHeight: 22 },
  notice: { fontSize: 13, color: C.muted, lineHeight: 21, marginTop: 16 },
  error: { color: C.red, fontWeight: '700', marginTop: 14, lineHeight: 22 },
  saveButton: { backgroundColor: C.green, padding: 18, minHeight: 52, borderRadius: 13, alignItems: 'center', marginTop: 20 },
  saveText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  goalRow: { backgroundColor: C.greenSoft, padding: 12, borderRadius: 12, gap: 8 },
  disabled: { opacity: 0.55 },
});
