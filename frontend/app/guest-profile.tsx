
/**
 * FoodFit AI - Guest and Family Profiles
 * Accessible, responsive profile management.
 */

import { useState } from 'react';

import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import type { FamilyMember } from '@/services/api';

import {
  C,
  FONT,
  SPACE,
  LAYOUT,
  BREAKPOINTS,
} from '@/constants/theme';

// =====================================================
// 1. PROFILE OPTIONS
// =====================================================

const CONDITIONS = [
  'Diabetes',
  'Prediabetes',
  'High blood pressure',
  'High cholesterol',
  'Hypothyroidism',
  'Hyperthyroidism',
  'Celiac disease',
  'Obesity',
  'Kidney disease',
  'Heart disease',
  'Acid reflux',
  'Irritable bowel syndrome',
  'Lactose intolerance',
];

const ALLERGIES = [
  'Peanuts',
  'Tree nuts',
  'Milk',
  'Eggs',
  'Soy',
  'Wheat',
  'Fish',
  'Shellfish',
  'Sesame',
];

const PREFERENCES = [
  'Vegetarian',
  'Vegan',
  'Gluten-free',
  'Dairy-free',
  'Low sugar',
  'Low sodium',
  'Low fat',
  'High protein',
  'Halal',
  'Kosher',
];

const RELATIONSHIPS = [
  'Self',
  'Spouse / Partner',
  'Child',
  'Parent',
  'Sibling',
  'Grandparent',
  'Other',
];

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

type NutritionGoals = FamilyMember['custom_limits'];

type HealthField =
  | 'conditions'
  | 'allergies'
  | 'medications'
  | 'dietary_preferences'
  | 'doctor_restrictions';

const HEALTH_FIELDS: HealthField[] = [
  'conditions',
  'allergies',
  'medications',
  'dietary_preferences',
  'doctor_restrictions',
];

// =====================================================
// 2. ACCESSIBLE BUTTON
// =====================================================

function ActionButton({
  label,
  onPress,
  outline = false,
  disabled = false,
  danger = false,
}: {
  label: string;
  onPress: () => void;
  outline?: boolean;
  disabled?: boolean;
  danger?: boolean;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        outline ? s.outlineButton : s.primaryButton,
        danger && s.dangerButton,
        focused && s.focused,
        disabled && s.disabled,
      ]}
    >
      <Text
        style={[
          outline ? s.outlineText : s.primaryText,
          danger && s.removeText,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

// =====================================================
// 3. ACCESSIBLE CHECKBOX
// =====================================================

function CheckOption({
  label,
  checked,
  onPress,
  radio = false,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
  radio?: boolean;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      accessibilityRole={radio ? 'radio' : 'checkbox'}
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        s.option,
        checked && s.optionSelected,
        focused && s.focused,
      ]}
    >
      <View
        style={[
          s.checkbox,
          radio && s.radio,
          checked && s.checkboxSelected,
        ]}
      >
        <Text style={s.checkmark}>
          {checked ? (radio ? '●' : '✓') : ''}
        </Text>
      </View>

      <Text style={s.optionText}>{label}</Text>
    </Pressable>
  );
}

// =====================================================
// 4. COLLAPSIBLE SECTION
// =====================================================

function SectionToggle({
  title,
  expanded,
  onPress,
}: {
  title: string;
  expanded: boolean;
  onPress: () => void;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ expanded }}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        s.sectionToggle,
        focused && s.focused,
      ]}
    >
      <Text style={s.toggleTitle}>{title}</Text>

      <Text style={s.toggleSymbol}>
        {expanded ? '−' : '+'}
      </Text>
    </Pressable>
  );
}

// =====================================================
// 5. REUSABLE HEALTH SECTION
// =====================================================

function HealthSection({
  title,
  description,
  options,
  values,
  onChange,
  placeholder,
  custom,
  onCustomChange,
  initiallyOpen = true,
}: {
  title: string;
  description?: string;
  options: string[];
  values: string[];
  onChange: (values: string[]) => void;
  placeholder: string;
  custom: string;
  onCustomChange: (value: string) => void;
  initiallyOpen?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState('');

  const [expanded, setExpanded] = useState(
    initiallyOpen || values.length > 0
  );

  function toggle(value: string) {
    const existing = values.find(
      item => item.toLowerCase() === value.toLowerCase()
    );

    if (existing !== undefined) {
      onChange(values.filter(item => item !== existing));
    } else {
      if (values.length >= 30) {
        setError('You can add up to 30 entries.');
        return;
      }

      onChange([...values, value]);
    }

    setError('');
  }

  function addCustom() {
    const value = custom.trim();

    if (!value) return;

    if (
      values.some(
        item => item.toLowerCase() === value.toLowerCase()
      )
    ) {
      setError('This entry is already added.');
      return;
    }

    if (values.length >= 30) {
      setError('You can add up to 30 entries.');
      return;
    }

    onChange([...values, value]);
    onCustomChange('');
    setError('');
  }

  const customValues = values.filter(
    value =>
      !options.some(
        option =>
          option.toLowerCase() === value.toLowerCase()
      )
  );

  return (
    <View style={s.section}>
      <SectionToggle
        title={`${title}${values.length ? ` (${values.length})` : ''}`}
        expanded={expanded}
        onPress={() => setExpanded(!expanded)}
      />

      {!expanded && values.length > 0 && (
        <Text style={s.description}>
          {values.join(', ')}
        </Text>
      )}

      {expanded && (
        <View style={s.sectionBody}>
          {!!description && (
            <Text style={s.description}>{description}</Text>
          )}

          {options.length > 0 && (
            <View style={s.optionsGrid}>
              {options.map(option => (
                <CheckOption
                  key={option}
                  label={option}
                  checked={values.some(
                    item =>
                      item.toLowerCase() ===
                      option.toLowerCase()
                  )}
                  onPress={() => toggle(option)}
                />
              ))}
            </View>
          )}

          {customValues.map(value => (
            <View key={value} style={s.customItem}>
              <Text style={s.customItemText}>{value}</Text>

              <ActionButton
                label={`Remove ${value}`}
                outline
                danger
                onPress={() =>
                  onChange(values.filter(item => item !== value))
                }
              />
            </View>
          ))}

          <Text style={s.label}>Add your own entry</Text>

          <View style={s.customInputRow}>
            <TextInput
              style={[
                s.input,
                s.flexInput,
                focused && s.focused,
              ]}
              placeholder={placeholder}
              placeholderTextColor={C.muted}
              accessibilityLabel={`Add custom ${title}`}
              value={custom}
              maxLength={120}
              onChangeText={value => {
                onCustomChange(value);
                setError('');
              }}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onSubmitEditing={addCustom}
              returnKeyType="done"
            />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Add entry to ${title}`}
              accessibilityState={{
                disabled: !custom.trim(),
              }}
              disabled={!custom.trim()}
              onPress={addCustom}
              style={[
                s.addButton,
                !custom.trim() && s.disabled,
              ]}
            >
              <Text style={s.primaryText}>+ Add</Text>
            </Pressable>
          </View>

          {!!error && (
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={s.errorText}
            >
              {error}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

// =====================================================
// 6. NUTRITION GOAL LABEL
// =====================================================

function goalLabel(item: NutritionGoals[number]) {
  const option = NUTRITION_OPTIONS.find(
    value => value.key === item.nutrient
  );

  const label = option?.label || String(item.nutrient);

  const kind =
    item.min !== undefined ? 'Minimum' : 'Maximum';

  const amount = String(item.min ?? item.max);

  const basis =
    item.basis === 'serving'
      ? 'per serving'
      : 'per 100 g/ml';

  return (
    `${label}: ${kind} ${amount} ` +
    `${String(item.unit)} ${basis}`
  );
}

// =====================================================
// 7. OPTIONAL NUTRITION GOALS
// =====================================================

function NutritionGoalSection({
  values,
  onChange,
  amount,
  onAmountChange,
}: {
  values: NutritionGoals;
  onChange: (values: NutritionGoals) => void;
  amount: string;
  onAmountChange: (value: string) => void;
}) {
  // Nothing is selected by default.

  const [expanded, setExpanded] = useState(false);

  const [nutrient, setNutrient] =
    useState<string | null>(null);

  const [kind, setKind] =
    useState<'max' | 'min' | null>(null);

  const [basis, setBasis] =
    useState<'serving' | '100g' | null>(null);

  const [focused, setFocused] = useState(false);
  const [error, setError] = useState('');

  const option = NUTRITION_OPTIONS.find(
    item => item.key === nutrient
  );

  function clearSelection() {
    setNutrient(null);
    setKind(null);
    setBasis(null);
    onAmountChange('');
    setError('');
  }

  function closeForm() {
    clearSelection();
    setExpanded(false);
  }

  function toggleNutrient(key: string) {
    setNutrient(previous =>
      previous === key ? null : key
    );

    onAmountChange('');
    setError('');
  }

  function addGoal() {
    setError('');

    if (!nutrient || !option) {
      setError('Select a nutrient first.');
      return;
    }

    if (!kind) {
      setError('Select maximum or minimum.');
      return;
    }

    if (!basis) {
      setError('Select a measurement.');
      return;
    }

    const text = amount.trim();
    const number = Number(text);

    if (
      !/^\d+(\.\d+)?$/.test(text) ||
      !Number.isFinite(number) ||
      number < 0
    ) {
      setError('Enter a valid amount, such as 8 or 2.5.');
      return;
    }

    const duplicate = values.some(
      item =>
        item.nutrient === nutrient &&
        item.basis === basis &&
        item[kind] !== undefined
    );

    if (duplicate) {
      setError(
        'This goal already exists. Remove it before replacing it.'
      );
      return;
    }

    const invalidRange = values.some(
      item =>
        item.nutrient === nutrient &&
        item.basis === basis &&
        (
          kind === 'max'
            ? typeof item.min === 'number' &&
              item.min > number
            : typeof item.max === 'number' &&
              item.max < number
        )
    );

    if (invalidRange) {
      setError('The minimum cannot exceed the maximum.');
      return;
    }

    if (values.length >= 30) {
      setError('You can add up to 30 nutrition goals.');
      return;
    }

    const goal = {
      nutrient,
      unit: option.unit,
      basis,
      ...(kind === 'max'
        ? { max: number }
        : { min: number }),
    };

    onChange([...values, goal]);

    // Reset the form after adding a goal.
    // Existing saved goals remain unchanged.

    closeForm();
  }

  const canAdd = Boolean(
    nutrient &&
    kind &&
    basis &&
    amount.trim()
  );

  return (
    <View style={s.section}>
      <Text
        accessibilityRole="header"
        style={s.sectionTitle}
      >
        Personal Nutrition Goals
      </Text>

      <Text style={s.description}>
        Optional. Add your own nutrition targets.
      </Text>

      {/* SAVED GOALS */}

      {values.length === 0 ? (
        <Text style={s.description}>
          No nutrition goals added.
        </Text>
      ) : (
        <View style={s.savedGoals}>
          <Text style={s.label}>
            Saved goals ({values.length})
          </Text>

          {values.map((item, index) => (
            <View
              key={`${item.nutrient}-${item.basis}-${index}`}
              style={s.goalCard}
            >
              <Text style={s.goalTitle}>
                {goalLabel(item)}
              </Text>

              <ActionButton
                label={`Remove ${String(item.nutrient)} goal`}
                outline
                danger
                onPress={() => {
                  onChange(
                    values.filter((_, i) => i !== index)
                  );

                  setError('');
                }}
              />
            </View>
          ))}
        </View>
      )}

      {/* OPTIONAL FORM */}

      <CheckOption
        label="Add a nutrition goal"
        checked={expanded}
        onPress={() => {
          if (expanded) {
            closeForm();
          } else {
            setExpanded(true);
          }
        }}
      />

      {expanded && (
        <View style={s.nutritionForm}>
          <Text style={s.description}>
            Tap an option again to deselect it.
          </Text>

          <Text style={s.label}>Nutrient</Text>

          <View style={s.optionsGrid}>
            {NUTRITION_OPTIONS.map(item => (
              <CheckOption
                key={item.key}
                label={item.label}
                checked={nutrient === item.key}
                onPress={() => toggleNutrient(item.key)}
              />
            ))}
          </View>

          <Text style={s.label}>Goal type</Text>

          <View style={s.optionsGrid}>
            <CheckOption
              label="Maximum limit"
              checked={kind === 'max'}
              onPress={() => {
                setKind(previous =>
                  previous === 'max' ? null : 'max'
                );
                setError('');
              }}
            />

            <CheckOption
              label="Minimum target"
              checked={kind === 'min'}
              onPress={() => {
                setKind(previous =>
                  previous === 'min' ? null : 'min'
                );
                setError('');
              }}
            />
          </View>

          <Text style={s.label}>Measurement</Text>

          <View style={s.optionsGrid}>
            <CheckOption
              label="Per serving"
              checked={basis === 'serving'}
              onPress={() => {
                setBasis(previous =>
                  previous === 'serving' ? null : 'serving'
                );
                setError('');
              }}
            />

            <CheckOption
              label="Per 100 g/ml"
              checked={basis === '100g'}
              onPress={() => {
                setBasis(previous =>
                  previous === '100g' ? null : '100g'
                );
                setError('');
              }}
            />
          </View>

          {option && (
            <>
              <Text style={s.label}>
                Amount ({option.unit})
              </Text>

              <TextInput
                style={[
                  s.input,
                  focused && s.focused,
                ]}
                accessibilityLabel={
                  `Nutrition goal amount in ${option.unit}`
                }
                placeholder="Enter amount"
                placeholderTextColor={C.muted}
                keyboardType="decimal-pad"
                value={amount}
                maxLength={16}
                onChangeText={value => {
                  onAmountChange(value);
                  setError('');
                }}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onSubmitEditing={addGoal}
              />
            </>
          )}

          {!!error && (
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={s.errorText}
            >
              {error}
            </Text>
          )}

          <ActionButton
            label="+ Save Nutrition Goal"
            onPress={addGoal}
            disabled={!canAdd}
          />

          <View style={s.memberActions}>
            <ActionButton
              label="Clear Selections"
              outline
              onPress={clearSelection}
            />

            <ActionButton
              label="Cancel"
              outline
              onPress={closeForm}
            />
          </View>

          <Text style={s.smallText}>
            No medical nutrition limits are assigned
            automatically.
          </Text>
        </View>
      )}
    </View>
  );
}

// =====================================================
// 8. EMPTY PROFILE
// =====================================================

function emptyMember(
  relationship = 'Self'
): FamilyMember {
  return {
    id: '',
    name: '',
    relationship,
    conditions: [],
    allergies: [],
    medications: [],
    dietary_preferences: [],
    doctor_restrictions: [],
    custom_limits: [],
    consent_accepted: false,
  };
}

// =====================================================
// 9. MAIN GUEST PROFILE SCREEN
// =====================================================

export default function GuestProfile() {
  const { width } = useWindowDimensions();

  const isDesktop =
    width >= BREAKPOINTS.laptop;

  const {
    isGuest,
    ready,
    familyMembers,
    selectedMemberIds,
    selectedMembers,
    addFamilyMember,
    updateFamilyMember,
    removeFamilyMember,
    toggleFamilyMember,
    selectAllMembers,
    deselectAllMembers,
  } = useAuth();

  const [draft, setDraft] =
    useState<FamilyMember>(emptyMember());

  const [editingId, setEditingId] =
    useState<string | null>(null);

  const [showForm, setShowForm] =
    useState(familyMembers.length === 0);

  const [formVersion, setFormVersion] = useState(0);

  const [customEntries, setCustomEntries] =
    useState<Partial<Record<HealthField, string>>>({});

  const [nutritionAmount, setNutritionAmount] =
    useState('');

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [nameFocused, setNameFocused] =
    useState(false);


  // ===================================================
  // 10. PROFILE HELPERS
  // ===================================================

  function updateField<K extends keyof FamilyMember>(
    field: K,
    value: FamilyMember[K]
  ) {
    setDraft(previous => ({
      ...previous,
      [field]: value,
    }));

    setError('');
    setNotice('');
  }

  function updateCustom(
    field: HealthField,
    value: string
  ) {
    setCustomEntries(previous => ({
      ...previous,
      [field]: value,
    }));
  }

  function resetForm() {
    setDraft(emptyMember('Other'));
    setEditingId(null);
    setCustomEntries({});
    setNutritionAmount('');
    setShowForm(false);
    setFormVersion(previous => previous + 1);
  }

  // ===================================================
  // 11. SAVE FAMILY MEMBER
  // ===================================================

  function saveMember() {
    setError('');
    setNotice('');

    if (nutritionAmount.trim()) {
      setError(
        'Save or clear your pending nutrition goal first.'
      );
      return;
    }

    if (!draft.name.trim()) {
      setError('Please enter a name or nickname.');
      return;
    }

    if (!draft.consent_accepted) {
      setError('Please confirm your consent.');
      return;
    }

    if (!editingId && familyMembers.length >= 10) {
      setError('You can add up to 10 family profiles.');
      return;
    }

    const member: FamilyMember = {
      ...draft,
      id:
        editingId ||
        `member-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 10)}`,
      name: draft.name.trim(),
    };

    // Preserve custom entries typed but not yet added.

    for (const field of HEALTH_FIELDS) {
      const pending = customEntries[field]?.trim();

      if (!pending) continue;

      const alreadyExists = member[field].some(
        item =>
          item.toLowerCase() === pending.toLowerCase()
      );

      if (!alreadyExists) {
        if (member[field].length >= 30) {
          setError(
            'A health category cannot contain more than 30 entries.'
          );
          return;
        }

        member[field] = [
          ...member[field],
          pending,
        ];
      }
    }

    try {
      if (editingId) {
        updateFamilyMember(member);

        setNotice(
          `${member.name}'s profile was updated.`
        );
      } else {
        addFamilyMember(member);

        setNotice(
          `${member.name} was added to your family.`
        );
      }

      resetForm();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save this profile.'
      );
    }
  }

  // ===================================================
  // 12. EDIT FAMILY MEMBER
  // ===================================================

  function editMember(member: FamilyMember) {
    setDraft({
      ...member,
      conditions: [...member.conditions],
      allergies: [...member.allergies],
      medications: [...member.medications],
      dietary_preferences: [
        ...member.dietary_preferences,
      ],
      doctor_restrictions: [
        ...member.doctor_restrictions,
      ],
      custom_limits: [...member.custom_limits],
    });

    setCustomEntries({});
    setNutritionAmount('');
    setEditingId(member.id);
    setShowForm(true);
    setFormVersion(previous => previous + 1);
    setError('');
    setNotice('');
  }

  // ===================================================
  // 13. ADD FAMILY MEMBER
  // ===================================================

  function newMember() {
    if (familyMembers.length >= 10) {
      setError('You can add up to 10 family profiles.');
      return;
    }

    setDraft(
      emptyMember(
        familyMembers.length === 0
          ? 'Self'
          : 'Other'
      )
    );

    setCustomEntries({});
    setNutritionAmount('');
    setEditingId(null);
    setShowForm(true);
    setFormVersion(previous => previous + 1);
    setError('');
    setNotice('');
  }

  // ===================================================
  // 14. REMOVE FAMILY MEMBER
  // ===================================================

  function deleteMember(member: FamilyMember) {
    removeFamilyMember(member.id);

    if (editingId === member.id) {
      resetForm();
    }

    setError('');

    setNotice(
      `${member.name}'s profile was removed.`
    );
  }

  // ===================================================
  // 15. FICTIONAL EXPO SAMPLE FAMILY
  // ===================================================

  function loadSampleFamily() {
    if (familyMembers.length !== 0) {
      setError(
        'Remove existing profiles before loading a sample family.'
      );
      return;
    }

    const stamp = Date.now();

    const samples: FamilyMember[] = [
      {
        ...emptyMember('Self'),
        id: `sample-${stamp}-1`,
        name: 'Sample Parent',
        allergies: ['Soy'],
        consent_accepted: true,
      },
      {
        ...emptyMember('Spouse / Partner'),
        id: `sample-${stamp}-2`,
        name: 'Sample Partner',
        allergies: ['Milk'],
        consent_accepted: true,
      },
      {
        ...emptyMember('Child'),
        id: `sample-${stamp}-3`,
        name: 'Sample Child',
        allergies: ['Peanuts'],
        consent_accepted: true,
      },
    ];

    try {
      samples.forEach(addFamilyMember);

      resetForm();
      setError('');
      setNotice('Three fictional profiles were added.');
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load sample profiles.'
      );
    }
  }

  // ===================================================
  // 17. CONTINUE TO SCAN
  // ===================================================

  function continueToScan() {
    setError('');
    setNotice('');

    if (selectedMembers.length === 0) {
      setError(
        'Select at least one family member.'
      );
      return;
    }

    if (showForm) {
      setError(
        'Save or cancel the open profile first.'
      );
      return;
    }

    router.push('/guest-scan' as never);
  }

  // ===================================================
  // 18. SESSION PROTECTION
  // ===================================================

  if (!ready) {
    return (
      <View style={s.centerPage}>
        <Text style={s.description}>
          Loading FoodFit AI...
        </Text>
      </View>
    );
  }

  if (!isGuest) {
    return (
      <View style={s.centerPage}>
        <Text style={s.sectionTitle}>
          Guest session unavailable
        </Text>

        <ActionButton
          label="Return to Login"
          onPress={() => router.replace('/login')}
        />
      </View>
    );
  }

  // ===================================================
  // 19. MAIN USER INTERFACE
  // ===================================================

  return (
    <ScrollView
      style={s.page}
      contentContainerStyle={[
        s.pageContent,
        {
          padding: isDesktop
            ? LAYOUT.desktopPadding
            : LAYOUT.mobilePadding,
        },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={s.container}>

        <Text
          accessibilityRole="header"
          style={s.heading}
        >
          Your Family, Your Food Choices
        </Text>

        <Text style={s.intro}>
          Create profiles. Choose your family.
          Scan and compare your food.
        </Text>

        {/* PRIVACY */}

        <View style={s.infoBox}>
          <Text style={s.infoTitle}>
            Guest session · No account required
          </Text>

          <Text style={s.description}>
            For the expo, use fictional profiles.
            Guest profiles are temporary and cleared
            when you end the session.
          </Text>
        </View>

        {/* FEEDBACK */}

        {!!error && (
          <View style={s.errorBox}>
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="assertive"
              style={s.errorText}
            >
              {error}
            </Text>
          </View>
        )}

        {!!notice && (
          <View style={s.infoBox}>
            <Text
              accessibilityLiveRegion="polite"
              style={s.infoTitle}
            >
              {notice}
            </Text>
          </View>
        )}

        {/* MAIN LAYOUT */}

        <View
          style={[
            s.mainLayout,
            isDesktop && s.desktopLayout,
          ]}
        >

          {/* FAMILY PANEL */}

          <View
            style={[
              s.familyPanel,
              isDesktop && s.desktopFamilyPanel,
            ]}
          >
            <Text
              accessibilityRole="header"
              style={s.panelTitle}
            >
              My Family
            </Text>

            <Text style={s.memberCount}>
              {familyMembers.length} of 10 profiles
            </Text>

            {familyMembers.length === 0 && (
              <View style={s.emptyBox}>
                <Text style={s.sectionTitle}>
                  No profiles yet
                </Text>

                <Text style={s.description}>
                  Create a profile or try a sample family.
                </Text>
              </View>
            )}

            {familyMembers.map(member => (
              <View
                key={member.id}
                style={s.memberCard}
              >
                <Text style={s.memberName}>
                  {member.name}
                </Text>

                <Text style={s.relationship}>
                  {member.relationship}
                </Text>

                {member.conditions.length > 0 && (
                  <Text style={s.description}>
                    Conditions: {member.conditions.join(', ')}
                  </Text>
                )}

                {member.allergies.length > 0 && (
                  <Text style={s.description}>
                    Allergies: {member.allergies.join(', ')}
                  </Text>
                )}

                {member.dietary_preferences.length > 0 && (
                  <Text style={s.description}>
                    Preferences:{' '}
                    {member.dietary_preferences.join(', ')}
                  </Text>
                )}

                <Text style={s.description}>
                  Nutrition goals: {member.custom_limits.length}
                </Text>

                <CheckOption
                  label={`Include ${member.name} in scan`}
                  checked={selectedMemberIds.includes(member.id)}
                  onPress={() => toggleFamilyMember(member.id)}
                />

                <View style={s.memberActions}>
                  <ActionButton
                    label="Edit"
                    outline
                    onPress={() => editMember(member)}
                  />

                  <ActionButton
                    label="Remove"
                    outline
                    danger
                    onPress={() => deleteMember(member)}
                  />
                </View>
              </View>
            ))}

            <ActionButton
              label="+ Add Family Member"
              outline
              disabled={
                familyMembers.length >= 10 || showForm
              }
              onPress={newMember}
            />

            {/* QUICK EXPO DEMO */}

            {familyMembers.length === 0 && (
              <View style={s.sampleBox}>
                <Text style={s.infoTitle}>
                  Quick demonstration
                </Text>

                <Text style={s.description}>
                  Try three fictional profiles without
                  entering personal health information.
                </Text>

                <ActionButton
                  label="Try a Sample Family"
                  onPress={loadSampleFamily}
                />
              </View>
            )}

            {/* FAMILY SELECTION */}

            {familyMembers.length > 0 && (
              <View style={s.selectionBox}>
                <Text style={s.sectionTitle}>
                  Who are you shopping for?
                </Text>

                <CheckOption
                  label="Select entire family"
                  checked={
                    selectedMembers.length ===
                    familyMembers.length
                  }
                  onPress={() => {
                    if (
                      selectedMembers.length ===
                      familyMembers.length
                    ) {
                      deselectAllMembers();
                    } else {
                      selectAllMembers();
                    }
                  }}
                />

                <Text
                  style={s.selectionCount}
                  accessibilityLiveRegion="polite"
                >
                  {selectedMembers.length} of{' '}
                  {familyMembers.length} selected
                </Text>

                {!selectedMembers.length && (
                  <Text style={s.errorText}>
                    Select at least one member.
                  </Text>
                )}

                <ActionButton
                  label="Continue to Scan"
                  disabled={
                    !selectedMembers.length ||
                    showForm
                  }
                  onPress={continueToScan}
                />

                {showForm && (
                  <Text style={s.smallText}>
                    Save or cancel the open profile first.
                  </Text>
                )}
              </View>
            )}
          </View>

          {/* PROFILE FORM */}

          <View style={s.formPanel}>
            {showForm ? (
              <View key={formVersion}>

                <Text
                  accessibilityRole="header"
                  style={s.panelTitle}
                >
                  {editingId
                    ? 'Edit Family Profile'
                    : 'Create a Family Profile'}
                </Text>

                <Text style={s.description}>
                  Select only the requirements that apply.
                </Text>

                {/* NAME */}

                <Text style={s.label}>
                  Name or nickname
                </Text>

                <TextInput
                  style={[
                    s.input,
                    nameFocused && s.focused,
                  ]}
                  accessibilityLabel="Name or nickname"
                  placeholder="Example: Dad, Myself, Child 1"
                  placeholderTextColor={C.muted}
                  value={draft.name}
                  maxLength={60}
                  onChangeText={value =>
                    updateField('name', value)
                  }
                  onFocus={() => setNameFocused(true)}
                  onBlur={() => setNameFocused(false)}
                />

                {/* RELATIONSHIP */}

                <Text style={s.label}>
                  Relationship
                </Text>

                <View style={s.optionsGrid}>
                  {RELATIONSHIPS.map(relationship => (
                    <CheckOption
                      key={relationship}
                      label={relationship}
                      radio
                      checked={
                        draft.relationship === relationship
                      }
                      onPress={() =>
                        updateField(
                          'relationship',
                          relationship
                        )
                      }
                    />
                  ))}
                </View>

                {/* HEALTH CONDITIONS */}

                <HealthSection
                  title="Health Conditions"
                  description="Select or add a health condition."
                  options={CONDITIONS}
                  values={draft.conditions}
                  onChange={values =>
                    updateField('conditions', values)
                  }
                  placeholder="Enter another condition"
                  custom={customEntries.conditions || ''}
                  onCustomChange={value =>
                    updateCustom('conditions', value)
                  }
                />

                {/* ALLERGIES */}

                <HealthSection
                  title="Food Allergies"
                  description="Select or add a food allergy."
                  options={ALLERGIES}
                  values={draft.allergies}
                  onChange={values =>
                    updateField('allergies', values)
                  }
                  placeholder="Example: Mustard, Kiwi"
                  custom={customEntries.allergies || ''}
                  onCustomChange={value =>
                    updateCustom('allergies', value)
                  }
                />

                {/* DIETARY PREFERENCES */}

                <HealthSection
                  title="Dietary Preferences"
                  options={PREFERENCES}
                  values={draft.dietary_preferences}
                  onChange={values =>
                    updateField(
                      'dietary_preferences',
                      values
                    )
                  }
                  placeholder="Enter another preference"
                  custom={
                    customEntries.dietary_preferences || ''
                  }
                  onCustomChange={value =>
                    updateCustom(
                      'dietary_preferences',
                      value
                    )
                  }
                />

                {/* OPTIONAL NUTRITION GOALS */}

                <NutritionGoalSection
                  values={draft.custom_limits}
                  onChange={values =>
                    updateField('custom_limits', values)
                  }
                  amount={nutritionAmount}
                  onAmountChange={setNutritionAmount}
                />

                {/* OPTIONAL MEDICATIONS */}

                <HealthSection
                  title="Medications (Optional)"
                  description="Medication interaction checks are not currently supported."
                  options={[]}
                  values={draft.medications}
                  onChange={values =>
                    updateField('medications', values)
                  }
                  placeholder="Enter medication name"
                  custom={customEntries.medications || ''}
                  onCustomChange={value =>
                    updateCustom('medications', value)
                  }
                  initiallyOpen={false}
                />

                {/* OPTIONAL DOCTOR RESTRICTIONS */}

                <HealthSection
                  title="Doctor Restrictions (Optional)"
                  description="Add specific food restrictions."
                  options={[]}
                  values={draft.doctor_restrictions}
                  onChange={values =>
                    updateField(
                      'doctor_restrictions',
                      values
                    )
                  }
                  placeholder="Example: Avoid grapefruit"
                  custom={
                    customEntries.doctor_restrictions || ''
                  }
                  onCustomChange={value =>
                    updateCustom(
                      'doctor_restrictions',
                      value
                    )
                  }
                  initiallyOpen={false}
                />

                {/* LIMITATIONS */}

                <View style={s.warningBox}>
                  <Text style={s.warningTitle}>
                    Important
                  </Text>

                  <Text style={s.description}>
                    Not every health requirement is supported.
                    Results are educational and do not guarantee
                    food safety.
                  </Text>
                </View>

                {/* CONSENT */}

                <CheckOption
                  label={
                    'I consent to this temporary assessment ' +
                    'and have permission to provide this ' +
                    'family member’s information.'
                  }
                  checked={draft.consent_accepted}
                  onPress={() =>
                    updateField(
                      'consent_accepted',
                      !draft.consent_accepted
                    )
                  }
                />

                {!!error && (
                  <Text
                    accessibilityRole="alert"
                    accessibilityLiveRegion="assertive"
                    style={s.errorText}
                  >
                    {error}
                  </Text>
                )}

                {/* SAVE */}

                <ActionButton
                  label={
                    editingId
                      ? 'Save Changes'
                      : 'Save Family Member'
                  }
                  onPress={saveMember}

                />

                <ActionButton
                  label="Cancel"
                  outline
                  onPress={() => {
                    resetForm();
                    setError('');
                    setNotice('');
                  }}
                />
              </View>
            ) : (
              <View style={s.readyPanel}>
                <Text style={s.readySymbol}>✓</Text>

                <Text style={s.panelTitle}>
                  Your family profiles
                </Text>

                <Text style={s.description}>
                  Select who you are shopping for
                  and continue to scan.
                </Text>

                <Text style={s.selectionCount}>
                  {selectedMembers.length} selected
                </Text>

                <ActionButton
                  label="Continue to Scan"
                  disabled={
                    selectedMembers.length === 0
                  }
                  onPress={continueToScan}
                />

                <ActionButton
                  label="+ Add Another Member"
                  outline
                  disabled={familyMembers.length >= 10}
                  onPress={newMember}
                />
              </View>
            )}
          </View>
        </View>

        {/* FOOTER */}

        <Text style={s.footer}>
          FoodFit AI · Your food. Your family. Your choices.
        </Text>

        <Text style={s.footer}>
          Educational guidance, not medical advice.
          Always verify the actual package label.
        </Text>
      </View>
    </ScrollView>
  );
}

// =====================================================
// 20. ACCESSIBLE AND RESPONSIVE STYLES
// =====================================================

const s = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: 'transparent',
  },

  pageContent: {
    flexGrow: 1,
  },

  container: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    paddingBottom: SPACE.xxl,
  },

  centerPage: {
    flex: 1,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },

  heading: {
    color: C.ink,
    fontSize: FONT.title,
    fontWeight: '800',
  },

  intro: {
    color: C.muted,
    fontSize: FONT.body,
    lineHeight: 26,
    marginTop: SPACE.md,
    marginBottom: SPACE.lg,
  },

  mainLayout: {
    flexDirection: 'column',
    gap: SPACE.xl,
    marginTop: SPACE.xl,
  },

  desktopLayout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  familyPanel: {
    width: '100%',
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 20,
    padding: SPACE.xl,
  },

  desktopFamilyPanel: {
    width: 340,
  },

  formPanel: {
    flex: 1,
    minWidth: 0,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 20,
    padding: SPACE.xl,
  },

  panelTitle: {
    color: C.ink,
    fontSize: FONT.section,
    fontWeight: '800',
    marginBottom: SPACE.sm,
  },

  section: {
    borderTopWidth: 1,
    borderTopColor: C.line,
    paddingTop: SPACE.lg,
    marginTop: SPACE.lg,
  },

  sectionTitle: {
    color: C.ink,
    fontSize: FONT.subtitle,
    fontWeight: '800',
    marginBottom: SPACE.sm,
  },

  sectionToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    borderWidth: 2,
    borderColor: C.line,
    borderRadius: 12,
    padding: SPACE.md,
    backgroundColor: C.card,
    gap: SPACE.sm,
  },

  toggleTitle: {
    flex: 1,
    color: C.ink,
    fontSize: FONT.body,
    fontWeight: '800',
  },

  toggleSymbol: {
    color: C.green,
    fontSize: 24,
    fontWeight: '800',
  },

  sectionBody: {
    marginTop: SPACE.md,
  },

  description: {
    color: C.muted,
    fontSize: FONT.body,
    lineHeight: 24,
    marginBottom: SPACE.sm,
  },

  smallText: {
    color: C.muted,
    fontSize: FONT.small,
    lineHeight: 22,
    marginTop: SPACE.sm,
  },

  label: {
    color: C.ink,
    fontSize: FONT.body,
    fontWeight: '700',
    marginTop: SPACE.lg,
    marginBottom: SPACE.sm,
  },

  input: {
    minHeight: 52,
    borderWidth: 2,
    borderColor: C.line,
    borderRadius: 12,
    backgroundColor: C.card,
    color: C.ink,
    fontSize: FONT.input,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },

  focused: {
    borderColor: C.focus,
  },

  flexInput: {
    flex: 1,
    minWidth: 0,
  },

  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.sm,
    marginVertical: SPACE.md,
  },

  option: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderWidth: 2,
    borderColor: C.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: C.card,
    gap: SPACE.sm,
    maxWidth: '100%',
  },

  optionSelected: {
    backgroundColor: C.blueSoft,
    borderColor: C.blue,
  },

  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderColor: C.line,
    borderRadius: 5,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: C.card,
  },

  radio: {
    borderRadius: 12,
  },

  checkboxSelected: {
    backgroundColor: C.blue,
    borderColor: C.blue,
  },

  checkmark: {
    color: C.white,
    fontSize: 16,
    fontWeight: '900',
  },

  optionText: {
    color: C.ink,
    fontSize: FONT.small,
    lineHeight: 22,
    fontWeight: '600',
    flexShrink: 1,
  },

  customInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },

  customItem: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.blueSoft,
    borderRadius: 10,
    padding: SPACE.sm,
    marginTop: SPACE.sm,
    gap: SPACE.sm,
  },

  customItemText: {
    flex: 1,
    minWidth: 100,
    color: C.ink,
    fontSize: FONT.body,
  },

  nutritionForm: {
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 14,
    padding: SPACE.lg,
    marginTop: SPACE.md,
  },

  savedGoals: {
    marginBottom: SPACE.md,
  },

  goalCard: {
    backgroundColor: C.blueSoft,
    borderWidth: 1,
    borderColor: C.blue,
    borderRadius: 12,
    padding: SPACE.md,
    marginBottom: SPACE.sm,
  },

  goalTitle: {
    color: C.ink,
    fontSize: FONT.body,
    fontWeight: '700',
    lineHeight: 24,
  },

  addButton: {
    minHeight: 52,
    backgroundColor: C.green,
    borderRadius: 12,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },

  primaryButton: {
    minHeight: 52,
    backgroundColor: C.green,
    borderWidth: 3,
    borderColor: 'transparent',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACE.lg,
    marginTop: SPACE.lg,
  },

  primaryText: {
    color: C.white,
    fontSize: FONT.button,
    fontWeight: '800',
    textAlign: 'center',
  },

  outlineButton: {
    minHeight: 48,
    borderWidth: 2,
    borderColor: C.green,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACE.md,
    marginTop: SPACE.sm,
  },

  outlineText: {
    color: C.green,
    fontSize: FONT.body,
    fontWeight: '700',
    textAlign: 'center',
  },

  dangerButton: {
    borderColor: C.red,
  },

  disabled: {
    opacity: 0.5,
  },

  memberCount: {
    color: C.muted,
    fontSize: FONT.small,
    fontWeight: '700',
    marginVertical: SPACE.md,
  },

  memberCard: {
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.bg,
    borderRadius: 14,
    padding: SPACE.lg,
    marginBottom: SPACE.md,
    gap: SPACE.xs,
  },

  memberName: {
    color: C.ink,
    fontSize: FONT.subtitle,
    fontWeight: '800',
  },

  relationship: {
    color: C.muted,
    fontSize: FONT.small,
    fontWeight: '600',
    marginBottom: SPACE.sm,
  },

  memberActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: SPACE.sm,
    marginTop: SPACE.sm,
  },

  removeText: {
    color: C.red,
    fontSize: FONT.small,
    fontWeight: '700',
  },

  sampleBox: {
    backgroundColor: C.blueSoft,
    borderWidth: 1,
    borderColor: C.blue,
    borderRadius: 12,
    padding: SPACE.lg,
    marginTop: SPACE.lg,
  },

  selectionBox: {
    borderTopWidth: 1,
    borderTopColor: C.line,
    marginTop: SPACE.xl,
    paddingTop: SPACE.xl,
  },

  selectionCount: {
    color: C.blue,
    fontSize: FONT.body,
    fontWeight: '800',
    marginTop: SPACE.md,
  },

  emptyBox: {
    backgroundColor: C.bg,
    borderRadius: 12,
    padding: SPACE.lg,
    marginBottom: SPACE.md,
  },

  infoBox: {
    backgroundColor: C.blueSoft,
    borderWidth: 1,
    borderColor: C.blue,
    borderRadius: 14,
    padding: SPACE.lg,
    marginTop: SPACE.md,
  },

  infoTitle: {
    color: C.blue,
    fontSize: FONT.body,
    fontWeight: '800',
    marginBottom: SPACE.xs,
  },

  warningBox: {
    backgroundColor: C.amberSoft,
    borderWidth: 1,
    borderColor: C.amber,
    borderRadius: 12,
    padding: SPACE.lg,
    marginVertical: SPACE.xl,
  },

  warningTitle: {
    color: C.amber,
    fontSize: FONT.body,
    fontWeight: '800',
    marginBottom: SPACE.sm,
  },

  errorBox: {
    backgroundColor: C.redSoft,
    borderWidth: 1,
    borderColor: C.red,
    borderRadius: 12,
    padding: SPACE.lg,
    marginTop: SPACE.lg,
  },

  errorText: {
    color: C.red,
    fontSize: FONT.body,
    lineHeight: 24,
    fontWeight: '600',
    marginTop: SPACE.sm,
  },

  readyPanel: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },

  readySymbol: {
    color: C.blue,
    fontSize: 52,
    fontWeight: '800',
    marginBottom: SPACE.lg,
  },

  footer: {
    color: C.muted,
    fontSize: FONT.small,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: SPACE.lg,
  },
});
