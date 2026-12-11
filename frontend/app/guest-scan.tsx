
/**
 * FoodFit AI - Guest and Family Scanner
 *
 * Personalized product comparisons,
 * simple recommendations, family assessments,
 * accessible design and alternative products.
 */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import BarcodeScanner from '@/components/BarcodeScanner';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/services/api';

import {
  C,
  FONT,
  SPACE,
  LAYOUT,
  BREAKPOINTS,
} from '@/constants/theme';


// =====================================================
// 1. TYPES
// =====================================================

type ScanMode = 'camera' | 'manual';

type Product = {
  barcode: string;
  product_name?: string | null;
  brands?: string | null;
  image_url?: string | null;
  ingredients_text?: string | null;
  allergens?: string[];
  traces?: string[];
  missing_information?: string[];
  nutriments?: Record<string, unknown>;
  serving_size?: string | null;
  source_url?: string | null;
  source?: string;
};

type RequirementStatus =
  | 'match'
  | 'conflict'
  | 'possible_conflict'
  | 'no_match_unconfirmed'
  | 'limit_exceeded'
  | 'missing'
  | 'unsupported';

type RequirementResult = {
  type: string;
  value: unknown;
  status: RequirementStatus;
  reason: string;
  recommendation: string;
  matched_terms: string[];
  match_type?: string | null;
  rule_id?: string | null;
  rule_status?: string;
  source_title?: string | null;
  source_url?: string | null;
};

type Trigger = {
  type?: string;
  value?: string;
  reason?: string;
  matched_terms?: string[];
  source_title?: string | null;
  source_url?: string | null;
  rule_status?: string;
};

type UnsupportedRequirement = {
  type: string;
  value: unknown;
  reason: string;
};

type MemberResult = {
  member_id: string;
  member_name: string;
  relationship: string;
  assessment: string;
  display_title: string;
  confidence: string;
  explanation: string;
  recommendation: string;
  triggers: Trigger[];
  missing_information: string[];
  unsupported_requirements: UnsupportedRequirement[];
  requirement_results?: RequirementResult[];
};

type FamilyResult = {
  product: Product;
  overall_assessment: string;
  display_title: string;
  family_results: MemberResult[];
  selected_count: number;
  concern_count: number;
  incomplete_count: number;
  explanation: string;
  recommendation: string;
  disclaimer: string;
  comparison_reason?: string;
};

type AlternativesResult = {
  original_barcode: string;
  alternatives: FamilyResult[];
  message: string;
  disclaimer: string;
};

type IconName = keyof typeof Ionicons.glyphMap;


// =====================================================
// 2. GENERAL HELPERS
// =====================================================

function normalizeBarcode(value: string) {
  return value.replace(/\D/g, '');
}

function validBarcode(value: string) {
  return /^[0-9]{8,14}$/.test(value);
}

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Something went wrong. Please try again.';
}

function displayValue(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }

  return JSON.stringify(value) || 'Unknown';
}

function capitalize(value: string) {
  if (!value) return '';

  return value.charAt(0).toUpperCase() + value.slice(1);
}

function requirementName(item: RequirementResult) {

  const value = capitalize(
    displayValue(item.value)
  );

  if (item.type === 'food_allergy') {
    return /allerg/i.test(value)
      ? value
      : `${value} allergy`;
  }

  if (item.type === 'custom_limit') {
    return `${value} goal`;
  }

  return value;
}


// =====================================================
// 3. ACCESSIBLE RESULT COLORS AND ICONS
// =====================================================

function assessmentStyle(assessment: string): {
  color: string;
  background: string;
  icon: IconName;
  title: string;
} {

  switch (assessment) {

    case 'Potential concern':
      return {
        color: C.red,
        background: C.redSoft,
        icon: 'close-circle-outline',
        title: "Sorry! This product may not match your profile.",
      };

    case 'Consume with caution':
      return {
        color: C.amber,
        background: C.amberSoft,
        icon: 'alert-circle-outline',
        title: 'Dietary or nutrition caution',
      };

    case 'Suitable based on available information':
      return {
        color: C.blue,
        background: C.blueSoft,
        icon: 'checkmark-circle-outline',
        title: 'Good news! Matches your checked requirements.',
      };

    default:
      return {
        color: '#334155',
        background: '#E9EDF1',
        icon: 'information-circle-outline',
        title: 'Sorry! Some information is unavailable.',
      };
  }
}


function requirementStyle(item: RequirementResult): {
  color: string;
  background: string;
  icon: IconName;
  title: string;
} {

  if (item.match_type === 'condition_caution') {
    return { color: C.amber, background: C.amberSoft,
      icon: 'alert-circle-outline', title: 'Dietary caution' };
  }
  if (item.match_type === 'minimum_not_met') {
    return { color: C.amber, background: C.amberSoft,
      icon: 'alert-circle-outline', title: 'Below your nutrition target' };
  }
  switch (item.status) {

    case 'match':
      return {
        color: C.blue,
        background: C.blueSoft,
        icon: 'checkmark-circle-outline',
        title: 'Matches your requirement',
      };

    case 'conflict':
      return {
        color: C.red,
        background: C.redSoft,
        icon: 'close-circle-outline',
        title: 'Does not match your requirement',
      };

    case 'possible_conflict':
      return {
        color: C.red,
        background: C.redSoft,
        icon: 'warning-outline',
        title: 'Possible ingredient conflict',
      };

    case 'limit_exceeded':
      return {
        color: C.amber,
        background: C.amberSoft,
        icon: 'alert-circle-outline',
        title: 'Exceeds your saved limit',
      };

    case 'no_match_unconfirmed':
      return {
        color: C.amber,
        background: C.amberSoft,
        icon: 'search-outline',
        title: 'Check incomplete',
      };

    case 'missing':
      return {
        color: '#334155',
        background: '#E9EDF1',
        icon: 'information-circle-outline',
        title: 'Product information unavailable',
      };

    default:
      return {
        color: '#334155',
        background: '#E9EDF1',
        icon: 'help-circle-outline',
        title: 'This requirement is not supported yet',
      };
  }
}


// =====================================================
// 4. ACCESSIBLE BUTTON
// =====================================================

function ActionButton({
  label,
  onPress,
  disabled = false,
  outline = false,
  icon,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  outline?: boolean;
  icon?: IconName;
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
        focused && s.focused,
        disabled && s.disabled,
      ]}
    >

      {!!icon && (
        <Ionicons
          name={icon}
          size={22}
          color={outline ? C.green : C.white}
        />
      )}

      <Text
        style={[
          outline ? s.outlineText : s.primaryText,
          { flexShrink: 1 },
        ]}
      >
        {label}
      </Text>

    </Pressable>
  );
}


// =====================================================
// 5. FAMILY MEMBER CHECKBOX
// =====================================================

function FamilyCheckbox({
  label,
  description,
  checked,
  disabled = false,
  onPress,
}: {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {

  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={
        description
          ? `${label}. ${description}`
          : label
      }
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        s.memberCard,
        checked && s.selectedCard,
        focused && s.focused,
        disabled && s.disabled,
      ]}
    >

      <View
        style={[
          s.checkbox,
          checked && s.checkedBox,
        ]}
      >
        <Text style={s.checkmark}>
          {checked ? '✓' : ''}
        </Text>
      </View>

      <View style={s.flex}>

        <Text style={s.memberName}>
          {label}
        </Text>

        {!!description && (
          <Text style={s.description}>
            {description}
          </Text>
        )}

      </View>

    </Pressable>
  );
}


// =====================================================
// 6. EXPANDABLE DETAILS
// =====================================================

function Expandable({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {

  const [expanded, setExpanded] = useState(false);
  const [focused, setFocused] = useState(false);

  return (
    <View style={s.expandable}>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={title}
        onPress={() => setExpanded(value => !value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          s.expandableHeader,
          focused && s.focused,
        ]}
      >

        <Text style={s.expandableTitle}>
          {title}
        </Text>

        <Ionicons
          name={
            expanded
              ? 'chevron-up-outline'
              : 'chevron-down-outline'
          }
          size={22}
          color={C.ink}
        />

      </Pressable>

      {expanded && (
        <View style={s.expandableContent}>
          {children}
        </View>
      )}

    </View>
  );
}


// =====================================================
// 7. PRODUCT IMAGE
// =====================================================

function ProductImage({
  product,
}: {
  product: Product;
}) {

  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [product.image_url]);

  if (!product.image_url || failed) {

    return (
      <View style={s.noImage}>

        <Ionicons
          name="image-outline"
          size={36}
          color={C.muted}
        />

        <Text style={s.description}>
          No image available
        </Text>

      </View>
    );
  }

  return (
    <Image
      source={{ uri: product.image_url }}
      style={s.productImage}
      accessibilityLabel={
        product.product_name || 'Product image'
      }
      onError={() => setFailed(true)}
    />
  );
}


// =====================================================
// 8. SOURCE LINK
// =====================================================

function SourceLink({
  title,
  url,
}: {
  title: string;
  url?: string | null;
}) {

  const [failed, setFailed] = useState(false);
  const [focused, setFocused] = useState(false);

  if (!url || !url.startsWith('https://')) {
    return null;
  }

  return (
    <View>

      <Pressable
        accessibilityRole="link"
        accessibilityLabel={title}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          s.sourceButton,
          focused && s.focused,
        ]}
        onPress={() => {
          setFailed(false);

          void Linking.openURL(url).catch(() => {
            setFailed(true);
          });
        }}
      >
        <Text style={s.link}>
          {title} ↗
        </Text>
      </Pressable>

      {failed && (
        <Text style={s.errorText}>
          Unable to open this reference.
        </Text>
      )}

    </View>
  );
}


// =====================================================
// 9. PRODUCT HEADER
// =====================================================

function ProductHeader({
  product,
}: {
  product: Product;
}) {

  return (
    <View style={s.productHeader}>

      <ProductImage product={product} />

      <View style={s.flex}>

        <Text style={s.productName}>
          {product.product_name || 'Unnamed product'}
        </Text>

        <Text style={s.description}>
          {product.brands || 'Brand unavailable'}
        </Text>

        <Text style={s.description}>
          Barcode: {product.barcode}
        </Text>

      </View>

    </View>
  );
}


// =====================================================
// 10. NUTRITION INFORMATION
// =====================================================

function NutritionInformation({
  product,
}: {
  product: Product;
}) {

  const nutrition = product.nutriments || {};

  const nutrients = [
    {
      label: 'Calories',
      key: 'energy-kcal',
      unit: 'kcal',
    },
    {
      label: 'Carbohydrates',
      key: 'carbohydrates',
      unit: 'g',
    },
    {
      label: 'Total sugars',
      key: 'sugars',
      unit: 'g',
    },
    {
      label: 'Protein',
      key: 'proteins',
      unit: 'g',
    },
    {
      label: 'Total fat',
      key: 'fat',
      unit: 'g',
    },
    {
      label: 'Saturated fat',
      key: 'saturated-fat',
      unit: 'g',
    },
    {
      label: 'Fiber',
      key: 'fiber',
      unit: 'g',
    },
    { label: 'Trans fat', key: 'trans-fat', unit: 'g' },
    { label: 'Potassium', key: 'potassium', unit: 'mg' },
    { label: 'Phosphorus', key: 'phosphorus', unit: 'mg' },
    {
      label: 'Sodium',
      key: 'sodium',
      unit: 'mg',
    },
  ];

  const [basis, setBasis] = useState<
    '100g' | 'serving'
  >('100g');

  return (
    <View>

      {!!product.serving_size && (
        <Text style={s.description}>
          Serving size: {product.serving_size}
        </Text>
      )}

      <View style={s.horizontal}>

        <ActionButton
          label="Per 100 g/ml"
          outline={basis !== '100g'}
          onPress={() => setBasis('100g')}
        />

        <ActionButton
          label="Per serving"
          outline={basis !== 'serving'}
          onPress={() => setBasis('serving')}
        />

      </View>

      {nutrients.map(item => {

        const raw = nutrition[
          `${item.key}_${basis}`
        ];

        let number: number | null = null;

        if (
          typeof raw === 'number' ||
          (
            typeof raw === 'string' &&
            raw.trim() !== ''
          )
        ) {

          const parsed = Number(raw);

          if (
            Number.isFinite(parsed) &&
            parsed >= 0
          ) {

            const converted =
              item.unit === 'mg'
                ? parsed * 1000
                : parsed;

            if (Number.isFinite(converted)) {
              number = converted;
            }
          }
        }

        return (
          <View
            key={item.key}
            style={s.nutritionRow}
          >

            <Text style={s.bodyText}>
              {item.label}
            </Text>

            <Text style={s.memberName}>
              {number === null
                ? 'Unavailable'
                : `${Number(number.toFixed(2))} ${item.unit}`}
            </Text>

          </View>
        );
      })}

      <Text style={s.description}>
        Values are reported by the product database.
        Check the package nutrition label.
      </Text>

    </View>
  );
}


// =====================================================
// 11. PRODUCT DETAILS
// =====================================================

function ProductDetails({
  product,
}: {
  product: Product;
}) {

  return (
    <>

      <Expandable title="View Ingredients & Allergens">

        <Text style={s.label}>
          Ingredients
        </Text>

        <Text style={s.bodyText}>
          {product.ingredients_text ||
            'Ingredient information unavailable.'}
        </Text>

        <Text style={s.label}>
          Reported allergens
        </Text>

        <Text style={s.bodyText}>
          {product.allergens?.length
            ? product.allergens.join(', ')
            : 'Allergen information unavailable.'}
        </Text>

        <Text style={s.label}>
          May contain / cross-contact
        </Text>

        <Text style={s.bodyText}>
          {product.traces?.length
            ? product.traces.join(', ')
            : 'Cross-contact information unavailable.'}
        </Text>

        <Text style={s.description}>
          Missing allergen information does not
          mean the product is allergen-free.
        </Text>

        {!!product.missing_information?.length && (
          <View style={s.warningBox}>

            <Text style={s.warningTitle}>
              Missing information
            </Text>

            <Text style={s.bodyText}>
              {product.missing_information.join(', ')}
            </Text>

          </View>
        )}

        <SourceLink
          title="View product source"
          url={product.source_url}
        />

      </Expandable>

      <Expandable title="View Nutrition Information">

        <NutritionInformation product={product} />

      </Expandable>

    </>
  );
}


// =====================================================
// 12. INDIVIDUAL REQUIREMENT RESULT
// =====================================================

function RequirementCard({
  item,
}: {
  item: RequirementResult;
}) {

  const visual = requirementStyle(item);

  return (
    <View
      style={[
        s.requirementCard,
        {
          backgroundColor: visual.background,
          borderColor: visual.color,
        },
      ]}
    >

      <View style={s.horizontal}>

        <Ionicons
          name={visual.icon}
          size={26}
          color={visual.color}
        />

        <View style={s.flex}>

          <Text style={s.memberName}>
            {requirementName(item)}
          </Text>

          <Text
            style={[
              s.statusText,
              { color: visual.color },
            ]}
          >
            {visual.title}
          </Text>

        </View>

      </View>

      <Text style={s.bodyText}>
        {item.reason}
      </Text>

      {!!item.matched_terms?.length && !item.reason && (
        <Text style={s.description}>
          Detected: {item.matched_terms.join(', ')}
        </Text>
      )}

      {item.status !== 'match' && (
        <Text style={s.actionText}>
          {item.recommendation}
        </Text>
      )}

    </View>
  );
}


// =====================================================
// 13. DETAILED ASSESSMENT REFERENCES
// =====================================================

function AssessmentDetails({
  result,
}: {
  result: MemberResult;
}) {

  const checks = result.requirement_results || [];

  return (
    <Expandable title="View Assessment Details & References">

      <Text style={s.label}>
        Evidence confidence: {result.confidence}
      </Text>

      <Text style={s.description}>
        Confidence describes the available evidence,
        not the probability that a product is safe.
      </Text>

      {!!result.missing_information?.length && (
        <>

          <Text style={s.label}>
            Missing product information
          </Text>

          {result.missing_information.map(
            (item, index) => (
              <Text
                key={index}
                style={s.bodyText}
              >
                • {item}
              </Text>
            )
          )}

        </>
      )}

      {!!result.unsupported_requirements?.length && (
        <>

          <Text style={s.label}>
            Requirements not supported
          </Text>

          {result.unsupported_requirements.map(
            (item, index) => (
              <View key={index}>

                <Text style={s.memberName}>
                  {displayValue(item.value)}
                </Text>

                <Text style={s.description}>
                  {item.reason}
                </Text>

              </View>
            )
          )}

        </>
      )}

      {checks.map((item, index) => (

        <View key={index}>

          {!!item.source_title && (
            <SourceLink
              title={item.source_title}
              url={item.source_url}
            />
          )}

          {item.rule_status === 'draft' && (
            <Text style={s.description}>
              {requirementName(item)}:
              preliminary screening rule,
              not clinically validated.
            </Text>
          )}

        </View>

      ))}

      {!checks.length &&
        (result.triggers || []).map(
          (trigger, index) => (
            <SourceLink
              key={index}
              title={
                trigger.source_title ||
                'Supporting guidance'
              }
              url={trigger.source_url}
            />
          )
        )}

    </Expandable>
  );
}


// =====================================================
// 14. INDIVIDUAL MEMBER RESULT
// =====================================================

function MemberResultCard({ result }: { result: MemberResult }) {
  const checks = result.requirement_results || [];
  const conflict = checks.find(item => item.status === 'conflict' || (item.status === 'possible_conflict' && item.match_type !== 'condition_caution'));
  const caution = checks.find(item => item.status === 'limit_exceeded' || item.match_type === 'minimum_not_met' || item.match_type === 'condition_caution');
  const unknown = checks.find(item => ['missing', 'unsupported', 'no_match_unconfirmed'].includes(item.status));
  const incomplete = !!unknown || !!result.missing_information?.length || !!result.unsupported_requirements?.length || result.assessment === 'Insufficient information' || !checks.length;
  const status = conflict || result.assessment === 'Potential concern' || !!result.triggers?.length ? 'Potential concern' : caution || result.assessment === 'Consume with caution' ? 'Consume with caution' : incomplete ? 'Insufficient information' : result.assessment;
  const visual = assessmentStyle(status);
  const label = status === 'Potential concern' ? 'Does not match' : status === 'Consume with caution' ? 'Use caution' : status === 'Suitable based on available information' ? 'Matches checked requirements' : 'Needs verification';
  const primary = status === 'Potential concern' ? conflict : status === 'Consume with caution' ? caution : unknown || checks[0];
  const reason = primary ? `${requirementName(primary)}: ${requirementStyle(primary).title.toLowerCase()}` : result.explanation || 'Review the package label';
  return (
    <View style={[s.memberResultCard, { borderColor: visual.color }]}>
      <View style={s.horizontal}>
        <Ionicons name={visual.icon} size={26} color={visual.color} />
        <View style={s.flex}>
          <Text style={s.memberName}>{result.member_name} · {result.relationship}</Text>
          <Text style={[s.bodyText, { color: visual.color }]}>
            <Text style={{ fontWeight: '700' }}>{label}</Text>{' — '}{reason}{incomplete && status !== 'Insufficient information' ? '; checks incomplete' : ''}.
          </Text>
        </View>
      </View>
      <Expandable title="View details & references">
        {checks.map((item, index) => <RequirementCard key={index} item={item} />)}
        <Text style={s.bodyText}>{result.explanation}</Text>
        <Text style={s.actionText}>{result.recommendation}</Text>
        <AssessmentDetails result={result} />
      </Expandable>
    </View>
  );
}


// =====================================================
// 15. COMPLETE FAMILY RESULT
// =====================================================

function CompactAlternativeCard({ result }: { result: FamilyResult }) {
  const members = result.family_results || [];
  const checks = members.flatMap(member => member.requirement_results || []);
  const conflict = result.concern_count > 0 || result.overall_assessment === 'Potential concern' || members.some(member => member.assessment === 'Potential concern');
  const incomplete = !members.length || result.incomplete_count > 0 || !!result.product.missing_information?.length || members.some(member =>
    member.assessment === 'Insufficient information' || !!member.missing_information?.length || !!member.unsupported_requirements?.length) || checks.some(item => ['missing', 'unsupported', 'no_match_unconfirmed'].includes(item.status));
  const caution = result.overall_assessment === 'Consume with caution' || members.some(member => member.assessment === 'Consume with caution') || checks.some(item => item.status === 'limit_exceeded' || item.match_type === 'minimum_not_met' || item.match_type === 'condition_caution');
  const status = conflict ? 'Potential concern' : incomplete ? 'Insufficient information' : caution ? 'Consume with caution' : result.overall_assessment === 'Suitable based on available information' ? 'Suitable based on available information' : 'Insufficient information';
  const visual = assessmentStyle(status);
  const label = conflict ? 'Does not match' : incomplete ? 'Needs verification' : caution ? 'Use caution' : status === 'Suitable based on available information' ? 'Matches checked goals' : 'Needs verification';
  const reason = (result.comparison_reason || result.explanation || 'Review the package label.')
    .replace(/(\d+(?:\.\d+)?% (?:less|more) [^:]+): [^;]+?(?:per 100 g\/ml|per serving)\./g, '$1.')
    .replace(/ Meets \d+ additional family nutrition goal\(s\)\./g, '')
    .replace(/ Some checks remain incomplete\./g, '')
    .replace(/ Some dietary cautions remain\./g, '')
    .replace(/Saved goal still not met\./g, 'Goal still not met.')
    .trim();
  return (
    <View style={s.compactAlternative}>
      <ProductImage product={result.product} />
      <View style={s.flex}>
        <Text style={s.memberName}>{result.product.product_name || 'Unnamed product'}</Text>
        <Text style={[s.bodyText, { color: visual.color }]}>
          <Ionicons name={visual.icon} size={18} color={visual.color} />{' '}
          <Text style={{ fontWeight: '700' }}>{label}</Text> — {reason}{incomplete ? ' Checks incomplete.' : ''}{caution && !/goal still not met/i.test(reason) ? ' Dietary cautions remain.' : ''}
        </Text>
      </View>
    </View>
  );
}

function FamilyResultCard({
  result,
  alternative = false,
}: {
  result: FamilyResult;
  alternative?: boolean;
}) {

  if (alternative) {
    return <CompactAlternativeCard result={result} />;
  }

  const visual = assessmentStyle(
    result.overall_assessment
  );

  const singleMember =
    result.family_results.length === 1;

  return (
    <View style={s.resultContainer}>

      {/* Avoid repeating the same recommendation
          for a single-person assessment. */}

      {!singleMember && (
        <View
          style={[
            s.recommendationBox,
            {
              backgroundColor: visual.background,
              borderColor: visual.color,
            },
          ]}
        >

          <View style={s.horizontal}>

            <Ionicons
              name={visual.icon}
              size={34}
              color={visual.color}
            />

            <Text
              accessibilityRole="header"
              style={[
                s.resultTitle,
                {
                  color: visual.color,
                  flex: 1,
                },
              ]}
            >
              {result.concern_count > 0 ? 'Family conflict detected' : result.incomplete_count > 0 ? 'Some family checks incomplete' : visual.title}
            </Text>

          </View>

          <Text style={s.description}>
            {result.selected_count} members checked
            {' · '}
            {result.concern_count} with conflicts
            {' · '}
            {result.incomplete_count} incomplete
          </Text>

        </View>
      )}

      {!!result.comparison_reason && (
        <View style={s.infoBox}>

          <Text style={s.infoTitle}>
            Why compare this product?
          </Text>

          <Text style={s.bodyText}>
            {result.comparison_reason}
          </Text>

        </View>
      )}

      {result.family_results.map(member => (
        <MemberResultCard key={member.member_id} result={member} />
      ))}

      <Text style={s.disclaimer}>
        {result.disclaimer ||
          'Educational guidance. Check the package label.'}
      </Text>

    </View>
  );
}


// =====================================================
// 16. MAIN GUEST SCANNER
// =====================================================

export default function GuestScan() {

  const { width } = useWindowDimensions();

  const isDesktop =
    width >= BREAKPOINTS.laptop;

  const {
    ready,
    isGuest,
    familyMembers,
    selectedMemberIds,
    selectedMembers,
    toggleFamilyMember,
    selectAllMembers,
    deselectAllMembers,
  } = useAuth();

  const [mode, setMode] =
    useState<ScanMode>('manual');

  const [barcode, setBarcode] = useState('');

  const [product, setProduct] =
    useState<Product | null>(null);

  const [result, setResult] =
    useState<FamilyResult | null>(null);

  const [alternatives, setAlternatives] =
    useState<AlternativesResult | null>(null);

  const [loading, setLoading] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);

  const [
    findingAlternatives,
    setFindingAlternatives,
  ] = useState(false);


  const [cameraActive, setCameraActive] =
    useState(false);

  const [inputFocused, setInputFocused] =
    useState(false);

  const [error, setError] = useState('');

  const busy =
    loading ||
    analyzing ||
    findingAlternatives;

  const mounted = useRef(true);
  const screenActive = useRef(false);
  const sessionActive = useRef(isGuest);

  const requestId = useRef(0);
  const requestBusy = useRef(false);
  const scanLocked = useRef(true);

  const scrollRef = useRef<ScrollView>(null);

  const resultsY = useRef(0);
  const alternativesY = useRef(0);

  const scrollToResults = useRef(false);
  const scrollToAlternatives = useRef(false);

  // Scan-only exclusions; never mutate saved family profiles.
  const [excludedGoals, setExcludedGoals] = useState<Record<string, boolean>>({});
  const goalKey = (id: string, goal: unknown, index: number) =>
    JSON.stringify([id, index, goal]);
  const assessmentMembers = selectedMembers.map(member => ({
    ...member,
    custom_limits: member.custom_limits.filter((goal, index) =>
      !excludedGoals[goalKey(member.id, goal, index)]),
  }));
  const selectionKey = JSON.stringify(assessmentMembers);

  sessionActive.current = isGuest;


// =====================================================
// 17. SESSION CLEANUP
// =====================================================

  useEffect(() => {

    mounted.current = true;

    return () => {

      mounted.current = false;
      requestId.current += 1;
      scanLocked.current = true;

    };

  }, []);

  useFocusEffect(
    useCallback(() => {

      screenActive.current = true;

      return () => {

        screenActive.current = false;
        requestId.current += 1;
        scanLocked.current = true;

        scrollToResults.current = false;
        scrollToAlternatives.current = false;

        setCameraActive(false);
        setExcludedGoals({});
        setProduct(null);
        setResult(null);
        setAlternatives(null);
        setBarcode('');
        setError('');

      };

    }, [])
  );

  useEffect(() => {

    if (!isGuest) {

      requestId.current += 1;
      scanLocked.current = true;

      scrollToResults.current = false;
      scrollToAlternatives.current = false;

      setCameraActive(false);
      setProduct(null);
      setResult(null);
      setAlternatives(null);
      setBarcode('');
      setError('');

    }

  }, [isGuest]);

  useEffect(() => {

    requestId.current += 1;

    scrollToResults.current = false;
    scrollToAlternatives.current = false;

    setResult(null);
    setAlternatives(null);

  }, [selectionKey]);

  function requestIsCurrent(id: number) {

    return (
      mounted.current &&
      screenActive.current &&
      sessionActive.current &&
      requestId.current === id
    );
  }

  function clearResults() {

    scrollToResults.current = false;
    scrollToAlternatives.current = false;

    setResult(null);
    setAlternatives(null);
    setError('');
  }

  function closeCamera() {

    scanLocked.current = true;
    setCameraActive(false);
  }


// =====================================================
// 18. PRODUCT LOOKUP
// =====================================================

  async function findProduct(value: string) {

    if (
      !isGuest ||
      busy ||
      requestBusy.current
    ) return;

    if (!selectedMembers.length) {

      setError(
        'Select at least one family member.'
      );

      return;
    }

    const cleanBarcode =
      normalizeBarcode(value);

    if (!validBarcode(cleanBarcode)) {

      setError(
        'Enter a barcode containing 8–14 digits.'
      );

      return;
    }

    requestBusy.current = true;

    const id = ++requestId.current;

    try {

      closeCamera();

      setLoading(true);

      clearResults();

      setProduct(null);
      setBarcode(cleanBarcode);

      const data: Product =
        await api.product(cleanBarcode);

      if (!requestIsCurrent(id)) return;

      if (!data?.barcode) {

        throw new Error(
          'Sorry! Product information is unavailable.'
        );
      }

      setProduct(data);

    } catch (err: unknown) {

      if (requestIsCurrent(id)) {
        setError(errorMessage(err));
      }

    } finally {

      requestBusy.current = false;

      if (mounted.current) {
        setLoading(false);
      }

    }
  }


// =====================================================
// 19. CAMERA SCANNING
// =====================================================

  function openCamera() {

    if (busy || requestBusy.current) return;

    if (!selectedMembers.length) {

      setError(
        'Select at least one family member first.'
      );

      return;
    }

    requestId.current += 1;

    clearResults();

    setProduct(null);
    setBarcode('');

    scanLocked.current = false;

    setMode('camera');
    setCameraActive(true);
  }

  function handleBarcodeDetected(value: string) {

    if (
      scanLocked.current ||
      requestBusy.current ||
      !sessionActive.current ||
      !screenActive.current
    ) return;

    const detected =
      normalizeBarcode(value);

    if (!validBarcode(detected)) return;

    closeCamera();

    setBarcode(detected);

    void findProduct(detected);
  }

  function handleCameraError(message: string) {

    closeCamera();

    setError(
      message ||
      'Camera unavailable. Try manual entry.'
    );
  }


// =====================================================
// 20. PERSONALIZED ASSESSMENT
// =====================================================

  async function analyzeProduct() {

    if (
      !product ||
      busy ||
      requestBusy.current ||
      !isGuest
    ) return;

    if (!selectedMembers.length) {

      setError(
        'Select at least one family member.'
      );

      return;
    }

    requestBusy.current = true;

    const id = ++requestId.current;

    try {

      setAnalyzing(true);

      clearResults();

      closeCamera();

      const data: FamilyResult =
        await api.guestAssess(
          product.barcode,
          assessmentMembers
        );

      if (!requestIsCurrent(id)) return;

      if (
        !data ||
        !Array.isArray(data.family_results) ||
        data.family_results.length !==
          selectedMembers.length
      ) {

        throw new Error(
          'The server returned incomplete results.'
        );
      }

      const returnedIds = new Set(
        data.family_results.map(
          member => member.member_id
        )
      );

      if (
        returnedIds.size !== selectedMembers.length ||
        selectedMembers.some(
          member => !returnedIds.has(member.id)
        )
      ) {

        throw new Error(
          'The returned results do not match your selected profiles.'
        );
      }

      if (
        data.product?.barcode !== product.barcode
      ) {

        throw new Error(
          'The returned assessment does not match the scanned product.'
        );
      }

      scrollToResults.current = true;

      setProduct(data.product);
      setResult(data);

    } catch (err: unknown) {

      if (requestIsCurrent(id)) {
        setError(errorMessage(err));
      }

    } finally {

      requestBusy.current = false;

      if (mounted.current) {
        setAnalyzing(false);
      }

    }
  }


// =====================================================
// 21. FIND ALTERNATIVE PRODUCTS
// =====================================================

  async function findAlternatives() {

    if (
      !product ||
      !result ||
      busy ||
      requestBusy.current ||
      !isGuest
    ) return;

    if (!selectedMembers.length) {

      setError(
        'Select at least one family member.'
      );

      return;
    }

    requestBusy.current = true;

    const id = ++requestId.current;

    try {

      setFindingAlternatives(true);

      setAlternatives(null);
      setError('');

      const data: AlternativesResult =
        await api.guestAlternatives(
          product.barcode,
          assessmentMembers
        );

      if (!requestIsCurrent(id)) return;

      if (
        !data ||
        !Array.isArray(data.alternatives) ||
        data.original_barcode !== product.barcode
      ) {

        throw new Error(
          'Alternative product information is unavailable.'
        );
      }

      // Reject comparison results that do not
      // correspond to the selected family.

      const expectedIds = new Set(
        selectedMembers.map(member => member.id)
      );

      const validAlternatives =
        data.alternatives.filter(candidate => {

          const members =
            candidate.family_results || [];

          const ids = new Set(
            members.map(member => member.member_id)
          );

          return (
            members.length === expectedIds.size &&
            ids.size === expectedIds.size &&
            members.every(
              member => expectedIds.has(member.member_id)
            ) &&
            members.every(
              member =>
                member.assessment !== 'Potential concern' &&
                !member.triggers?.length &&
                !(member.requirement_results || []).some(item =>
                  item.status === 'conflict' ||
                  (item.status === 'possible_conflict' &&
                    item.match_type !== 'condition_caution'))
            )
          );
        });

      scrollToAlternatives.current = true;

      setAlternatives({
        ...data,
        alternatives: validAlternatives,
      });

    } catch (err: unknown) {

      if (requestIsCurrent(id)) {
        setError(errorMessage(err));
      }

    } finally {

      requestBusy.current = false;

      if (mounted.current) {
        setFindingAlternatives(false);
      }

    }
  }


// =====================================================
// 22. RESET AND NAVIGATION
// =====================================================

  function resetProduct() {

    if (busy) return;

    requestId.current += 1;

    closeCamera();

    clearResults();

    setBarcode('');
    setProduct(null);
    setMode('manual');

    scrollRef.current?.scrollTo({
      y: 0,
      animated: true,
    });
  }

  function changeSelection(action: () => void) {

    if (busy) return;

    closeCamera();

    clearResults();

    action();
  }

  function manageProfiles() {

    if (busy) return;

    closeCamera();

    clearResults();

    setProduct(null);

    router.replace('/guest-profile' as never);
  }

// =====================================================
// 23. SESSION PROTECTION
// =====================================================

  if (!ready) {

    return (
      <View style={s.centerPage}>

        <ActivityIndicator
          size="large"
          color={C.green}
        />

        <Text style={s.description}>
          Loading FoodFit AI...
        </Text>

      </View>
    );
  }

  if (!isGuest) {

    return (
      <View style={s.centerPage}>

        <Text style={s.heading}>
          Guest session unavailable
        </Text>

        <ActionButton
          label="Return to Login"
          onPress={() => router.replace('/login')}
        />

      </View>
    );
  }


// =====================================================
// 24. MAIN SCREEN
// =====================================================

  return (

    <ScrollView
      ref={scrollRef}
      style={s.page}
      contentContainerStyle={{
        padding: isDesktop
          ? LAYOUT.desktopPadding
          : LAYOUT.mobilePadding,
      }}
      keyboardShouldPersistTaps="handled"
    >

      <View style={s.container}>

        <Text
          accessibilityRole="header"
          style={s.heading}
        >
          Scan. Compare. Decide.
        </Text>

        <Text style={s.intro}>
          Discover how your food matches your
          personal and family requirements.
        </Text>

        <Text style={s.description}>
          Guest session · No account required
        </Text>


        {/* RESPONSIVE SCANNER LAYOUT */}

        <View
          style={[
            s.mainLayout,
            isDesktop && s.desktopLayout,
          ]}
        >

          {/* FAMILY SELECTION */}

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
              Who are you shopping for?
            </Text>

            <Text style={s.description}>
              Select the profiles you want to compare.
            </Text>

            {familyMembers.length > 0 && (

              <FamilyCheckbox
                label="Select entire family"
                checked={
                  selectedMembers.length ===
                  familyMembers.length
                }
                disabled={busy}
                onPress={() =>
                  changeSelection(() => {

                    if (
                      selectedMembers.length ===
                      familyMembers.length
                    ) {
                      deselectAllMembers();
                    } else {
                      selectAllMembers();
                    }

                  })
                }
              />

            )}

            {familyMembers.map(member => (

              <FamilyCheckbox
                key={member.id}
                label={member.name}
                description={[
                  member.relationship,
                  ...member.conditions,
                  ...member.allergies,
                  ...member.dietary_preferences,
                ].join(' · ')}
                checked={
                  selectedMemberIds.includes(
                    member.id
                  )
                }
                disabled={busy}
                onPress={() =>
                  changeSelection(() =>
                    toggleFamilyMember(member.id)
                  )
                }
              />

            ))}

            <Text
              accessibilityLiveRegion="polite"
              style={s.selectionCount}
            >
              {selectedMembers.length} of{' '}
              {familyMembers.length} selected
            </Text>

            {selectedMembers.some(member => member.custom_limits.length > 0) && (
              <Expandable title="Choose nutrition goals for this scan">
                <Text style={s.description}>Uncheck optional goals to skip them for this scan. Saved goals are unchanged. Allergies and medical restrictions remain active.</Text>
                {selectedMembers.map(member => member.custom_limits.length > 0 && (
                  <View key={member.id}>
                    <Text style={s.label}>{member.name}</Text>
                    {member.custom_limits.map((goal, index) => {
                      const key = goalKey(member.id, goal, index);
                      return <FamilyCheckbox key={key}
                        label={capitalize(String(goal.nutrient))}
                        description={`${goal.min !== undefined ? 'Minimum' : 'Maximum'} ${String(goal.min ?? goal.max)} ${String(goal.unit)} ${goal.basis === 'serving' ? 'per serving' : 'per 100 g/ml'}`}
                        checked={!excludedGoals[key]} disabled={busy}
                        onPress={() => changeSelection(() => setExcludedGoals(previous => ({...previous, [key]: !previous[key]})))} />;
                    })}
                    <Text style={s.description}>{member.custom_limits.filter((goal, index) => !excludedGoals[goalKey(member.id, goal, index)]).length} of {member.custom_limits.length} goals included</Text>
                  </View>
                ))}
              </Expandable>
            )}

            {!selectedMembers.length && (
              <Text style={s.errorText}>
                Select at least one family member.
              </Text>
            )}

            <ActionButton
              label="Manage Family Profiles"
              icon="people-outline"
              outline
              disabled={busy}
              onPress={manageProfiles}
            />

          </View>


          {/* SCANNER PANEL */}

          <View style={s.scanPanel}>

            <Text
              accessibilityRole="header"
              style={s.panelTitle}
            >
              Scan Your Food
            </Text>

            <Text style={s.description}>
              Scan a barcode or enter it manually.
            </Text>

            <View style={s.modeSelector}>

              <Pressable
                accessibilityRole="button"
                accessibilityState={{
                  selected: mode === 'camera',
                  disabled: busy,
                }}
                disabled={busy}
                onPress={openCamera}
                style={[
                  s.modeButton,
                  mode === 'camera' &&
                    s.activeMode,
                ]}
              >

                <Ionicons
                  name="camera-outline"
                  size={24}
                  color={
                    mode === 'camera'
                      ? C.white
                      : C.ink
                  }
                />

                <Text
                  style={[
                    s.modeText,
                    mode === 'camera' &&
                      s.activeModeText,
                  ]}
                >
                  {mode === 'camera' ? '✓ ' : ''}
                  Camera Scan
                </Text>

              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityState={{
                  selected: mode === 'manual',
                  disabled: busy,
                }}
                disabled={busy}
                onPress={() => {
                  closeCamera();
                  setMode('manual');
                }}
                style={[
                  s.modeButton,
                  mode === 'manual' &&
                    s.activeMode,
                ]}
              >

                <Ionicons
                  name="keypad-outline"
                  size={24}
                  color={
                    mode === 'manual'
                      ? C.white
                      : C.ink
                  }
                />

                <Text
                  style={[
                    s.modeText,
                    mode === 'manual' &&
                      s.activeModeText,
                  ]}
                >
                  {mode === 'manual' ? '✓ ' : ''}
                  Manual Entry
                </Text>

              </Pressable>

            </View>


            {/* CAMERA SCANNER */}

            {mode === 'camera' && (

              <View style={s.scanArea}>

                {cameraActive ? (

                  <>

                    <BarcodeScanner
                      active={cameraActive}
                      onDetected={handleBarcodeDetected}
                      onError={handleCameraError}
                    />

                    <Text style={s.description}>
                      Keep the barcode steady
                      and well-lit.
                    </Text>

                    <ActionButton
                      label="Close Camera"
                      outline
                      onPress={closeCamera}
                    />

                  </>

                ) : (

                  <ActionButton
                    label="Open Camera"
                    icon="camera-outline"
                    disabled={
                      busy ||
                      !selectedMembers.length
                    }
                    onPress={openCamera}
                  />

                )}

              </View>

            )}


            {/* MANUAL BARCODE ENTRY */}

            {mode === 'manual' && (

              <View style={s.scanArea}>

                <Text style={s.label}>
                  Product barcode
                </Text>

                <TextInput
                  style={[
                    s.input,
                    inputFocused && s.focused,
                  ]}
                  accessibilityLabel="Product barcode"
                  value={barcode}
                  onChangeText={value => {

                    if (busy) return;

                    requestId.current += 1;

                    setBarcode(
                      normalizeBarcode(value)
                    );

                    setProduct(null);

                    clearResults();

                  }}
                  keyboardType="number-pad"
                  placeholder="Enter barcode number"
                  placeholderTextColor={C.muted}
                  maxLength={14}
                  editable={!busy}
                  onFocus={() =>
                    setInputFocused(true)
                  }
                  onBlur={() =>
                    setInputFocused(false)
                  }
                  onSubmitEditing={() =>
                    void findProduct(barcode)
                  }
                  returnKeyType="search"
                />

                <ActionButton
                  label={
                    loading
                      ? 'Finding Product...'
                      : 'Find Product'
                  }
                  icon="search-outline"
                  disabled={
                    busy ||
                    !selectedMembers.length ||
                    !validBarcode(barcode)
                  }
                  onPress={() =>
                    void findProduct(barcode)
                  }
                />

              </View>

            )}


            {/* PRODUCT LOOKUP LOADING */}

            {loading && (

              <View style={s.loadingBox}>

                <ActivityIndicator
                  size="large"
                  color={C.green}
                />

                <Text
                  accessibilityLiveRegion="polite"
                  style={s.description}
                >
                  Finding your product...
                </Text>

              </View>

            )}


            {/* PRODUCT FOUND */}

            {product && (

              <View style={s.productCard}>

                <View style={s.horizontal}>

                  <Ionicons
                    name="checkmark-circle-outline"
                    size={24}
                    color={C.blue}
                  />

                  <Text style={s.infoTitle}>
                    Product found
                  </Text>

                </View>

                <ProductHeader product={product} />

                <Text style={s.description}>
                  Comparing for:{' '}
                  {selectedMembers
                    .map(member => member.name)
                    .join(', ') ||
                    'Nobody selected'}
                </Text>

                <ActionButton
                  label={
                    analyzing
                      ? 'Comparing Your Profile...'
                      : 'Check If This Food Matches My Profile'
                  }
                  icon="scan-outline"
                  disabled={
                    busy ||
                    !selectedMembers.length
                  }
                  onPress={() =>
                    void analyzeProduct()
                  }
                />

                {analyzing && (

                  <View style={s.loadingBox}>

                    <ActivityIndicator
                      size="large"
                      color={C.green}
                    />

                    <Text
                      accessibilityLiveRegion="polite"
                      style={s.description}
                    >
                      Comparing ingredients with
                      your selected profiles...
                    </Text>

                  </View>

                )}

                {result && (

                  <ActionButton
                    label="View My Results"
                    icon="arrow-down-outline"
                    outline
                    onPress={() =>
                      scrollRef.current?.scrollTo({
                        y: resultsY.current,
                        animated: true,
                      })
                    }
                  />

                )}

                <ProductDetails product={product} />

                <ActionButton
                  label="Scan Another Product"
                  icon="barcode-outline"
                  outline
                  disabled={busy}
                  onPress={resetProduct}
                />

              </View>

            )}

            {!!error && !result && (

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

          </View>

        </View>


        {/* PERSONALIZED RESULTS */}

        {result && (

          <View
            style={s.resultsSection}
            onLayout={event => {

              resultsY.current =
                event.nativeEvent.layout.y;

              if (scrollToResults.current) {

                scrollToResults.current = false;

                scrollRef.current?.scrollTo({
                  y: resultsY.current,
                  animated: true,
                });

              }

            }}
          >

            <Text
              accessibilityRole="header"
              accessibilityLiveRegion="polite"
              style={s.heading}
            >
              {result.selected_count === 1
                ? 'Your Personalized Result'
                : "Your Family's Results"}
            </Text>

            <Text style={s.intro}>
              {result.product.product_name ||
                'Scanned product'}
            </Text>

            <FamilyResultCard result={result} />

            <ActionButton
              label={
                findingAlternatives
                  ? 'Finding Alternatives...'
                  : 'Find Better Alternatives'
              }
              icon="search-outline"
              disabled={busy}
              onPress={() =>
                void findAlternatives()
              }
            />

            <ActionButton
              label="Scan Another Product"
              icon="barcode-outline"
              outline
              disabled={busy}
              onPress={resetProduct}
            />

            {findingAlternatives && (

              <View style={s.loadingBox}>

                <ActivityIndicator
                  size="large"
                  color={C.green}
                />

                <Text
                  accessibilityLiveRegion="polite"
                  style={s.description}
                >
                  Comparing similar products
                  with your selected profiles...
                </Text>

              </View>

            )}

            {!!error && (

              <View style={s.errorBox}>

                <Text
                  accessibilityRole="alert"
                  style={s.errorText}
                >
                  {error}
                </Text>

              </View>

            )}

            {alternatives && (

              <ActionButton
                label="View Alternative Products"
                icon="arrow-down-outline"
                outline
                onPress={() =>
                  scrollRef.current?.scrollTo({
                    y: alternativesY.current,
                    animated: true,
                  })
                }
              />

            )}

          </View>

        )}


        {/* ALTERNATIVE PRODUCTS */}

        {alternatives && (

          <View
            style={s.resultsSection}
            onLayout={event => {

              alternativesY.current =
                event.nativeEvent.layout.y;

              if (scrollToAlternatives.current) {

                scrollToAlternatives.current = false;

                scrollRef.current?.scrollTo({
                  y: alternativesY.current,
                  animated: true,
                });

              }

            }}
          >

            <Text
              accessibilityRole="header"
              style={s.heading}
            >
              Alternative Products
            </Text>

            <Text style={s.intro}>
              {alternatives.alternatives.length
                ? `${alternatives.alternatives.length} comparison products found.`
                : 'Sorry! No better-matching products were found.'}
            </Text>

            {alternatives.alternatives.map(
              alternative => (

                <FamilyResultCard
                  key={alternative.product.barcode}
                  result={alternative}
                  alternative
                />

              )
            )}

            <Text style={s.disclaimer}>
              Comparison only. Check the package label. Missing information does not mean allergen-free. Prices and availability are not verified.
            </Text>

            <ActionButton
              label="Scan Another Product"
              icon="barcode-outline"
              disabled={busy}
              onPress={resetProduct}
            />

          </View>

        )}


        {/* FOOTER */}

        <Text style={s.footer}>
          FoodFit AI · Your food. Your family.
          Your choices.
        </Text>

        <Text style={s.disclaimer}>
          Educational guidance, not medical advice.
          Always check the actual package label.
        </Text>

      </View>

    </ScrollView>
  );
}


// =====================================================
// 25. RESPONSIVE AND ACCESSIBLE STYLES
// =====================================================

const s = StyleSheet.create({

  page: {
    flex: 1,
    backgroundColor: 'transparent',
  },

  container: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    paddingBottom: 40,
  },

  centerPage: {
    flex: 1,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 16,
  },

  flex: {
    flex: 1,
    minWidth: 0,
  },

  horizontal: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },

  heading: {
    fontSize: FONT.title,
    fontWeight: '800',
    color: C.ink,
  },

  intro: {
    fontSize: FONT.body,
    color: C.muted,
    lineHeight: 26,
    marginVertical: SPACE.md,
  },

  description: {
    fontSize: FONT.small,
    color: C.muted,
    lineHeight: 23,
    marginTop: 5,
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

  scanPanel: {
    flex: 1,
    minWidth: 0,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 20,
    padding: SPACE.xl,
  },

  panelTitle: {
    fontSize: FONT.section,
    fontWeight: '800',
    color: C.ink,
    marginBottom: 4,
  },

  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    padding: 14,
    borderWidth: 2,
    borderColor: C.line,
    borderRadius: 12,
    backgroundColor: C.card,
    marginTop: 12,
  },

  selectedCard: {
    borderColor: C.blue,
    backgroundColor: C.blueSoft,
  },

  checkbox: {
    width: 26,
    height: 26,
    borderWidth: 2,
    borderColor: '#687D70',
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.white,
  },

  checkedBox: {
    backgroundColor: C.blue,
    borderColor: C.blue,
  },

  checkmark: {
    color: C.white,
    fontSize: 18,
    fontWeight: '900',
  },

  memberName: {
    fontSize: FONT.body,
    fontWeight: '800',
    color: C.ink,
  },

  selectionCount: {
    color: C.blue,
    fontSize: FONT.body,
    fontWeight: '800',
    marginVertical: SPACE.lg,
  },

  modeSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: SPACE.xl,
  },

  modeButton: {
    flex: 1,
    minWidth: 120,
    minHeight: 54,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    borderWidth: 2,
    borderColor: '#687D70',
    borderRadius: 12,
    backgroundColor: C.card,
  },

  activeMode: {
    backgroundColor: C.green,
    borderColor: C.green,
  },

  modeText: {
    color: C.ink,
    fontSize: FONT.small,
    fontWeight: '800',
  },

  activeModeText: {
    color: C.white,
  },

  scanArea: {
    marginTop: SPACE.xl,
  },

  label: {
    color: C.ink,
    fontSize: FONT.body,
    fontWeight: '800',
    marginTop: 12,
    marginBottom: 6,
  },

  input: {
    minHeight: 56,
    borderWidth: 2,
    borderColor: '#687D70',
    borderRadius: 12,
    padding: 16,
    backgroundColor: C.white,
    color: C.ink,
    fontSize: FONT.input,
  },

  focused: {
    borderColor: C.focus,
    borderWidth: 3,
  },

  primaryButton: {
    minHeight: 54,
    backgroundColor: C.green,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: 'transparent',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 14,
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
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 10,
    backgroundColor: C.card,
  },

  outlineText: {
    color: C.green,
    fontSize: FONT.body,
    fontWeight: '700',
    textAlign: 'center',
  },

  disabled: {
    opacity: 0.5,
  },

  loadingBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },

  errorBox: {
    backgroundColor: C.redSoft,
    borderWidth: 1,
    borderColor: C.red,
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },

  errorText: {
    color: C.red,
    fontSize: FONT.body,
    fontWeight: '700',
    lineHeight: 24,
  },

  infoBox: {
    backgroundColor: C.blueSoft,
    borderWidth: 1,
    borderColor: C.blue,
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    gap: 6,
  },

  infoTitle: {
    color: C.blue,
    fontSize: FONT.body,
    fontWeight: '800',
  },

  warningBox: {
    backgroundColor: C.amberSoft,
    borderWidth: 1,
    borderColor: C.amber,
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    gap: 6,
  },

  warningTitle: {
    color: C.amber,
    fontSize: FONT.body,
    fontWeight: '800',
  },

  productCard: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 16,
    padding: 20,
    marginTop: 20,
    backgroundColor: C.card,
    gap: 10,
  },

  productHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 20,
    paddingVertical: 12,
  },

  productImage: {
    width: 96,
    height: 110,
    resizeMode: 'contain',
  },

  noImage: {
    width: 96,
    minHeight: 110,
    backgroundColor: C.bg,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },

  productName: {
    color: C.ink,
    fontSize: 26,
    fontWeight: '800',
    marginTop: 8,
  },

  sectionTitle: {
    color: C.ink,
    fontSize: FONT.subtitle,
    fontWeight: '800',
    marginTop: 20,
    marginBottom: 8,
  },

  bodyText: {
    color: C.ink,
    fontSize: FONT.body,
    lineHeight: 25,
  },

  actionText: {
    color: C.ink,
    fontSize: FONT.body,
    fontWeight: '600',
    lineHeight: 25,
    marginTop: 6,
  },

  resultsSection: {
    marginTop: 36,
  },

  compactAlternative: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    marginTop: 12,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 14,
  },

  resultContainer: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 20,
    padding: 20,
    marginTop: 16,
  },

  memberResultCard: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 16,
    padding: 16,
    marginTop: 16,
  },

  recommendationBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 20,
    marginTop: 16,
    gap: 10,
  },

  resultTitle: {
    fontSize: 23,
    fontWeight: '800',
    lineHeight: 31,
  },

  requirementCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginTop: 12,
    gap: 8,
  },

  statusText: {
    fontSize: FONT.small,
    fontWeight: '800',
    lineHeight: 23,
    marginTop: 4,
  },

  expandable: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    backgroundColor: C.card,
    marginTop: 14,
    overflow: 'hidden',
  },

  expandableHeader: {
    minHeight: 54,
    padding: 14,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },

  expandableTitle: {
    flex: 1,
    color: C.ink,
    fontSize: FONT.body,
    fontWeight: '700',
  },

  expandableContent: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: C.line,
    gap: 8,
  },

  nutritionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    paddingVertical: 12,
  },

  sourceButton: {
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: 8,
    paddingHorizontal: 4,
  },

  link: {
    color: C.blue,
    fontSize: FONT.small,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },

  disclaimer: {
    color: C.muted,
    fontSize: FONT.small,
    lineHeight: 23,
    marginTop: 20,
  },

  footer: {
    color: C.muted,
    fontSize: FONT.small,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 36,
  },

});
