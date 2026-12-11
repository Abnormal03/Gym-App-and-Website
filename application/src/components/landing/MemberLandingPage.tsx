import { useMemo, useRef, useState } from "react";
import type { ComponentProps } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewStyle,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { ThemeModeToggle } from "../common/ThemeModeToggle";
import { useTheme } from "../../hooks/useTheme";
import { type ThemePalette } from "../../constants/colors";

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];
const LANDING_TEXT_SCALE = 1.15;

const bookingSteps = [
  {
    icon: "magnify",
    title: "Find your gym",
    description:
      "Sign in to browse gyms, compare amenities, and choose a location that works for you.",
  },
  {
    icon: "calendar-check-outline",
    title: "Choose a package",
    description:
      "Pick from the packages and booking options available at your selected gym.",
  },
  {
    icon: "account-multiple-outline",
    title: "Add support",
    description:
      "Add a trainer, physiotherapist, or nutrition consultant when available.",
  },
  {
    icon: "credit-card-check-outline",
    title: "Review and pay",
    description: "Review your booking and complete payment securely in ETB.",
  },
  {
    icon: "qrcode-scan",
    title: "Check in and train",
    description:
      "Use your booking pass when its check-in window opens, then enjoy your session.",
  },
] as const;

const services = [
  {
    icon: "dumbbell",
    title: "Gym access",
    description:
      "Compare gym facilities, amenities, and the package options each location offers.",
  },
  {
    icon: "account-supervisor-outline",
    title: "Trainers and physiotherapists",
    description:
      "Add one-to-one support to your booking when a provider is available.",
  },
  {
    icon: "heart-pulse",
    title: "Nutrition consultants",
    description: "Get nutrition guidance as part of your training plan.",
  },
] as const;

const features = [
  {
    icon: "view-dashboard-outline",
    title: "Community feed",
    description: "Share your gym experience and connect with other members.",
  },
  {
    icon: "chat-outline",
    title: "Chat with providers",
    description: "Message your trainer, physiotherapist, or consultant.",
  },
  {
    icon: "video-outline",
    title: "Shared videos",
    description: "Watch exercise videos shared with you in chat.",
  },
  {
    icon: "star-outline",
    title: "Ratings and reviews",
    description: "Rate completed sessions and read member feedback.",
  },
  {
    icon: "credit-card-outline",
    title: "Payment history",
    description: "Review your payments and booking details in one place.",
  },
  {
    icon: "robot-outline",
    title: "Ask AI",
    description: "Get help finding a gym or planning a session.",
  },
] as const;

const questions = [
  {
    question: "Do I need an account to book?",
    answer:
      "Yes. Sign in or create a member account to browse gym listings and make a booking.",
  },
  {
    question: "How do packages work?",
    answer:
      "Package types and prices vary by gym. You can review the options for a gym before you book.",
  },
  {
    question: "How do I pay?",
    answer:
      "Payments are processed securely through Chapa, with amounts shown in ETB.",
  },
  {
    question: "Can I add a coach?",
    answer:
      "You can add available trainer, physiotherapist, or nutrition consultant services during booking.",
  },
  {
    question: "When can I check in?",
    answer:
      "Your booking check-in pass becomes available 30 minutes before the booking time.",
  },
] as const;

type SectionId = "how-it-works" | "packages" | "features" | "faq";
type LandingStyles = ReturnType<typeof createStyles>;
const landingSections: SectionId[] = [
  "how-it-works",
  "packages",
  "features",
  "faq",
];

export function MemberLandingPage() {
  const router = useRouter();
  const { theme: palette, mode, setMode } = useTheme();
  const { width } = useWindowDimensions();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const isNarrow = width < 760;
  const showNavCreateButton = width >= 440;
  const cardWidth: ViewStyle["width"] =
    width < 640 ? "100%" : width < 980 ? "48.5%" : "31.8%";
  const stepCardWidth: ViewStyle["width"] =
    width < 640 ? "100%" : width < 980 ? "48.5%" : "18.6%";
  const scrollRef = useRef<ScrollView | null>(null);
  const sectionPositions = useRef<Partial<Record<SectionId, number>>>({});
  const [activeSection, setActiveSection] = useState<SectionId | null>(null);
  const [expandedQuestion, setExpandedQuestion] = useState<number | null>(0);

  const goToAuth = (route: "login" | "signup") => {
    router.push(`/(app)/(auth)/${route}` as never);
  };

  const goToSection = (section: SectionId) => {
    setActiveSection(section);
    scrollRef.current?.scrollTo({
      y: sectionPositions.current[section] ?? 0,
      animated: true,
    });
  };

  const handleScroll = ({
    nativeEvent,
  }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const scrollPosition = nativeEvent.contentOffset.y + 120;
    let currentSection: SectionId | null = null;

    for (const section of landingSections) {
      if ((sectionPositions.current[section] ?? Infinity) <= scrollPosition) {
        currentSection = section;
      }
    }

    setActiveSection((current) =>
      current === currentSection ? current : currentSection,
    );
  };

  const rememberSection =
    (section: SectionId) => (event: LayoutChangeEvent) => {
      sectionPositions.current[section] = event.nativeEvent.layout.y;
    };

  return (
    <View style={styles.root}>
      <View style={styles.navBar}>
        <View style={[styles.navInner, isNarrow && styles.narrowNavInner]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Gym Platform home"
            onPress={() =>
              scrollRef.current?.scrollTo({ y: 0, animated: true })
            }
            style={styles.brand}
          >
            <View style={styles.brandIcon}>
              <MaterialCommunityIcons
                name="dumbbell"
                size={17}
                color="#FFFFFF"
              />
            </View>
            <Text style={styles.brandName}>Gym Platform</Text>
          </Pressable>

          {!isNarrow ? (
            <View style={styles.navLinks}>
              <NavLink
                label="How it works"
                active={activeSection === "how-it-works"}
                onPress={() => goToSection("how-it-works")}
                styles={styles}
              />
              <NavLink
                label="Packages"
                active={activeSection === "packages"}
                onPress={() => goToSection("packages")}
                styles={styles}
              />
              <NavLink
                label="Features"
                active={activeSection === "features"}
                onPress={() => goToSection("features")}
                styles={styles}
              />
              <NavLink
                label="FAQ"
                active={activeSection === "faq"}
                onPress={() => goToSection("faq")}
                styles={styles}
              />
            </View>
          ) : null}

          <View style={styles.navActions}>
            <ThemeModeToggle
              mode={mode}
              compact
              onChangeMode={(nextMode) => void setMode(nextMode)}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => goToAuth("login")}
              style={styles.signInButton}
            >
              <Text style={styles.signInText}>Sign in</Text>
            </Pressable>
            {showNavCreateButton ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => goToAuth("signup")}
                style={[styles.primaryButton, styles.navCreateButton]}
              >
                <Text style={styles.primaryButtonText}>Create account</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.pageScroll}
        contentContainerStyle={styles.scrollContent}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroSection}>
          <View style={[styles.heroInner, isNarrow && styles.narrowHeroInner]}>
            <View style={styles.heroCopy}>
              <View style={styles.badges}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>Addis Ababa</Text>
                </View>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>Prices in ETB</Text>
                </View>
              </View>
              <Text
                style={[styles.heroTitle, isNarrow && styles.narrowHeroTitle]}
              >
                Book the floor, the coach and the meal plan in one checkout.
              </Text>
              <Text style={styles.heroDescription}>
                Reserve gym time in Addis Ababa, add a trainer or
                physiotherapist, and chat with a nutrition consultant. Review
                your booking and payment in one place.
              </Text>
              <View
                style={[
                  styles.heroActions,
                  isNarrow && styles.narrowHeroActions,
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  onPress={() => goToAuth("signup")}
                  style={styles.primaryButton}
                >
                  <Text style={styles.primaryButtonText}>Create account</Text>
                  <MaterialCommunityIcons
                    name="arrow-right"
                    size={16}
                    color="#FFFFFF"
                  />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => goToAuth("login")}
                  style={styles.secondaryButton}
                >
                  <Text style={styles.secondaryButtonText}>Browse gyms</Text>
                </Pressable>
              </View>
              <Text style={styles.signInHint}>
                Sign in is required to view gym listings and booking options.
              </Text>
            </View>

            <View style={styles.previewColumn}>
              <BookingFlowPreview
                onPress={() => goToAuth("login")}
                palette={palette}
                styles={styles}
              />
            </View>
          </View>
        </View>

        <View style={styles.highlightsSection}>
          <View
            style={[
              styles.highlightsInner,
              isNarrow && styles.narrowHighlightsInner,
            ]}
          >
            <Highlight
              icon="credit-card-check-outline"
              title="One checkout"
              palette={palette}
              styles={styles}
            />
            <Highlight
              icon="calendar-range"
              title="Flexible packages"
              palette={palette}
              styles={styles}
            />
            <Highlight
              icon="cash"
              title="Prices in ETB"
              palette={palette}
              styles={styles}
            />
          </View>
        </View>

        <View
          onLayout={rememberSection("how-it-works")}
          style={[styles.section, styles.softSection]}
        >
          <SectionHeading
            title="Book in five steps"
            subtitle="From finding a gym to getting ready for your session."
            styles={styles}
          />
          <View style={styles.cardRow}>
            {bookingSteps.map((step, index) => (
              <View
                key={step.title}
                style={[styles.stepCard, { width: stepCardWidth }]}
              >
                <View style={styles.cardIcon}>
                  <MaterialCommunityIcons
                    name={step.icon}
                    size={19}
                    color={palette.primary}
                  />
                </View>
                <Text style={styles.stepNumber}>{index + 1}</Text>
                <Text style={styles.cardTitle}>{step.title}</Text>
                <Text style={styles.cardDescription}>{step.description}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.section, styles.whiteSection]}>
          <SectionHeading
            title="Three things you can book"
            subtitle="Build a session around the support you need."
            styles={styles}
          />
          <View style={styles.cardRow}>
            {services.map((service) => (
              <FeatureCard
                key={service.title}
                icon={service.icon}
                title={service.title}
                description={service.description}
                width={isNarrow ? "100%" : cardWidth}
                palette={palette}
                styles={styles}
              />
            ))}
          </View>
        </View>

        <View
          onLayout={rememberSection("packages")}
          style={[styles.section, styles.softSection]}
        >
          <View
            style={[
              styles.packageSectionInner,
              isNarrow && styles.narrowPackageInner,
            ]}
          >
            <View style={styles.packageCopy}>
              <Text style={styles.sectionTitle}>Choose how long you train</Text>
              <Text style={styles.sectionSubtitle}>
                Package types, prices, and rules are set by each gym, so you can
                review the details before you book.
              </Text>
              <View style={styles.durationRow}>
                {["Daily", "Weekly", "Monthly", "Annual"].map((duration) => (
                  <View key={duration} style={styles.durationCard}>
                    <MaterialCommunityIcons
                      name="calendar-blank-outline"
                      size={20}
                      color={palette.primary}
                    />
                    <Text style={styles.durationTitle}>{duration}</Text>
                    <Text style={styles.durationHint}>Where offered</Text>
                  </View>
                ))}
              </View>
            </View>
            <View style={styles.packageNote}>
              <Text style={styles.packageNoteEyebrow}>BEFORE YOU BOOK</Text>
              <Text style={styles.packageNoteTitle}>
                Compare the options available at your gym
              </Text>
              <Text style={styles.packageNoteText}>
                Exact prices and package benefits appear with the selected gym
                after you sign in.
              </Text>
            </View>
          </View>
        </View>

        <View
          onLayout={rememberSection("features")}
          style={[styles.section, styles.whiteSection]}
        >
          <SectionHeading
            title="Everything in one place"
            subtitle="Keep your training, conversations, and bookings together."
            styles={styles}
          />
          <View style={styles.featureGrid}>
            {features.map((feature) => (
              <FeatureRow
                key={feature.title}
                icon={feature.icon}
                title={feature.title}
                description={feature.description}
                narrow={isNarrow}
                palette={palette}
                styles={styles}
              />
            ))}
          </View>
        </View>

        <View
          onLayout={rememberSection("faq")}
          style={[styles.section, styles.softSection]}
        >
          <View style={[styles.faqInner, isNarrow && styles.narrowFaqInner]}>
            <View style={styles.faqIntro}>
              <Text style={styles.sectionTitle}>Questions, answered</Text>
              <Text style={styles.sectionSubtitle}>
                Learn how member bookings work before you create an account.
              </Text>
            </View>
            <View style={styles.faqList}>
              {questions.map((item, index) => {
                const isOpen = expandedQuestion === index;
                return (
                  <View key={item.question} style={styles.faqItem}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: isOpen }}
                      onPress={() => setExpandedQuestion(isOpen ? null : index)}
                      style={styles.faqQuestion}
                    >
                      <Text style={styles.faqQuestionText}>
                        {item.question}
                      </Text>
                      <MaterialCommunityIcons
                        name={isOpen ? "minus" : "plus"}
                        size={18}
                        color={palette.muted}
                      />
                    </Pressable>
                    {isOpen ? (
                      <Text style={styles.faqAnswer}>{item.answer}</Text>
                    ) : null}
                  </View>
                );
              })}
            </View>
          </View>
        </View>

        <View style={styles.finalCta}>
          <Text style={styles.finalCtaTitle}>Ready to train?</Text>
          <Text style={styles.finalCtaText}>
            Create a member account and book your first session.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => goToAuth("signup")}
            style={styles.finalCtaButton}
          >
            <Text style={styles.finalCtaButtonText}>Create account</Text>
          </Pressable>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerBrand}>Gym Platform</Text>
          <Text style={styles.footerText}>Train well. Feel stronger.</Text>
        </View>
      </ScrollView>
    </View>
  );
}

function NavLink({
  label,
  active,
  onPress,
  styles,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  styles: LandingStyles;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.navLinkButton, active && styles.navLinkButtonActive]}
    >
      <Text style={[styles.navLink, active && styles.navLinkActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

function BookingFlowPreview({
  onPress,
  palette,
  styles,
}: {
  onPress: () => void;
  palette: ThemePalette;
  styles: LandingStyles;
}) {
  return (
    <View style={styles.previewCard}>
      <View style={styles.previewHeader}>
        <View style={styles.previewBadge}>
          <MaterialCommunityIcons
            name="check-circle"
            size={13}
            color={palette.success}
          />
          <Text style={styles.previewBadgeText}>HOW BOOKING WORKS</Text>
        </View>
        <Text style={styles.previewTitle}>Your next workout, sorted.</Text>
        <Text style={styles.previewSubtitle}>
          A quick look at the member booking flow
        </Text>
      </View>
      <View style={styles.previewSteps}>
        {[
          ["1", "Choose a gym", "Browse locations after signing in"],
          ["2", "Pick a package", "See options available at that gym"],
          ["3", "Plan your session", "Add support, then review and pay"],
        ].map(([number, title, description]) => (
          <View key={number} style={styles.previewStep}>
            <View style={styles.previewStepNumber}>
              <Text style={styles.previewStepNumberText}>{number}</Text>
            </View>
            <View style={styles.previewStepCopy}>
              <Text style={styles.previewStepTitle}>{title}</Text>
              <Text style={styles.previewStepDescription}>{description}</Text>
            </View>
            <MaterialCommunityIcons
              name="chevron-right"
              size={20}
              color={palette.subtle}
            />
          </View>
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={styles.previewAction}
      >
        <Text style={styles.previewActionText}>Sign in to browse gyms</Text>
        <MaterialCommunityIcons name="arrow-right" size={16} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}

function Highlight({
  icon,
  title,
  palette,
  styles,
}: {
  icon: IconName;
  title: string;
  palette: ThemePalette;
  styles: LandingStyles;
}) {
  return (
    <View style={styles.highlight}>
      <MaterialCommunityIcons name={icon} size={21} color={palette.primary} />
      <Text style={styles.highlightTitle}>{title}</Text>
    </View>
  );
}

function SectionHeading({
  title,
  subtitle,
  styles,
}: {
  title: string;
  subtitle: string;
  styles: LandingStyles;
}) {
  return (
    <View style={styles.sectionHeading}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.sectionSubtitle}>{subtitle}</Text>
    </View>
  );
}

function FeatureCard({
  icon,
  title,
  description,
  width,
  palette,
  styles,
}: {
  icon: IconName;
  title: string;
  description: string;
  width: ViewStyle["width"];
  palette: ThemePalette;
  styles: LandingStyles;
}) {
  return (
    <View style={[styles.featureCard, { width }]}>
      <View style={styles.cardIcon}>
        <MaterialCommunityIcons name={icon} size={19} color={palette.primary} />
      </View>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={styles.cardDescription}>{description}</Text>
    </View>
  );
}

function FeatureRow({
  icon,
  title,
  description,
  narrow,
  palette,
  styles,
}: {
  icon: IconName;
  title: string;
  description: string;
  narrow: boolean;
  palette: ThemePalette;
  styles: LandingStyles;
}) {
  return (
    <View style={[styles.featureRow, narrow && styles.narrowFeatureRow]}>
      <View style={styles.smallCardIcon}>
        <MaterialCommunityIcons name={icon} size={17} color={palette.primary} />
      </View>
      <View style={styles.featureRowCopy}>
        <Text style={styles.featureRowTitle}>{title}</Text>
        <Text style={styles.featureRowDescription}>{description}</Text>
      </View>
    </View>
  );
}

function createStyles(palette: ThemePalette) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: palette.background },
    pageScroll: { flex: 1 },
    scrollContent: { flexGrow: 1 },
    navBar: {
      backgroundColor: palette.card,
      borderBottomWidth: 1,
      borderBottomColor: palette.border,
    },
    navInner: {
      width: "100%",
      maxWidth: 1600,
      minHeight: 64,
      alignSelf: "center",
      paddingHorizontal: 24,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 20,
    },
    narrowNavInner: { paddingHorizontal: 16, minHeight: 60, gap: 8 },
    brand: { flexDirection: "row", alignItems: "center", gap: 8 },
    brandIcon: {
      width: 27,
      height: 27,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: palette.primary,
    },
    brandName: {
      color: palette.foreground,
      fontSize: 14 * LANDING_TEXT_SCALE,
      fontWeight: "800",
    },
    navLinks: { flexDirection: "row", alignItems: "center", gap: 25 },
    navLinkButton: {
      height: 64,
      justifyContent: "center",
      borderBottomWidth: 2,
      borderBottomColor: "transparent",
    },
    navLinkButtonActive: { borderBottomColor: palette.primary },
    navLink: {
      color: palette.muted,
      fontSize: 12 * LANDING_TEXT_SCALE,
      fontWeight: "500",
    },
    navLinkActive: { color: palette.primary, fontWeight: "700" },
    navActions: { flexDirection: "row", alignItems: "center", gap: 12 },
    signInButton: { paddingHorizontal: 9, paddingVertical: 10 },
    signInText: {
      color: palette.foreground,
      fontSize: 12 * LANDING_TEXT_SCALE,
      fontWeight: "700",
    },
    primaryButton: {
      minHeight: 42,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingHorizontal: 17,
      borderRadius: 9,
      backgroundColor: palette.primary,
    },
    navCreateButton: { minHeight: 38, paddingHorizontal: 14 },
    primaryButtonText: {
      color: "#FFFFFF",
      fontSize: 12 * LANDING_TEXT_SCALE,
      fontWeight: "700",
    },
    secondaryButton: {
      minHeight: 42,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 18,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.card,
    },
    secondaryButtonText: {
      color: palette.foreground,
      fontSize: 12 * LANDING_TEXT_SCALE,
      fontWeight: "700",
    },
    heroSection: { backgroundColor: palette.background },
    heroInner: {
      width: "100%",
      maxWidth: 1600,
      minHeight: 430,
      alignSelf: "center",
      paddingHorizontal: 24,
      paddingVertical: 56,
      flexDirection: "row",
      alignItems: "center",
      gap: 52,
    },
    narrowHeroInner: {
      minHeight: 0,
      paddingHorizontal: 20,
      paddingVertical: 40,
      flexDirection: "column",
      alignItems: "stretch",
      gap: 30,
    },
    heroCopy: { flex: 1, minWidth: 0 },
    badges: { flexDirection: "row", gap: 8, marginBottom: 17 },
    badge: {
      backgroundColor: palette.soft,
      borderRadius: 12,
      paddingHorizontal: 9,
      paddingVertical: 5,
    },
    badgeText: {
      color: palette.primary,
      fontSize: 10 * LANDING_TEXT_SCALE,
      fontWeight: "700",
    },
    heroTitle: {
      maxWidth: 570,
      color: palette.foreground,
      fontSize: 46,
      lineHeight: 49,
      fontWeight: "800",
      letterSpacing: -1.3,
    },
    narrowHeroTitle: { fontSize: 35, lineHeight: 39, letterSpacing: -0.8 },
    heroDescription: {
      maxWidth: 530,
      marginTop: 16,
      color: palette.muted,
      fontSize: 15 * LANDING_TEXT_SCALE,
      lineHeight: 22 * LANDING_TEXT_SCALE,
    },
    heroActions: { flexDirection: "row", gap: 12, marginTop: 22 },
    narrowHeroActions: { flexWrap: "wrap" },
    signInHint: {
      marginTop: 12,
      color: palette.muted,
      fontSize: 11 * LANDING_TEXT_SCALE,
    },
    previewColumn: { flex: 1, minWidth: 0, alignItems: "center" },
    previewCard: {
      width: "100%",
      maxWidth: 640,
      padding: 22,
      borderRadius: 17,
      backgroundColor: palette.card,
      borderWidth: 1,
      borderColor: palette.border,
      shadowColor: "#18243B",
      shadowOpacity: 0.1,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 13 },
      elevation: 3,
    },
    previewHeader: {
      padding: 18,
      borderRadius: 12,
      backgroundColor: palette.background,
    },
    previewBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    previewBadgeText: {
      color: palette.success,
      fontSize: 9 * LANDING_TEXT_SCALE,
      fontWeight: "800",
      letterSpacing: 0.7,
    },
    previewTitle: {
      marginTop: 14,
      color: palette.foreground,
      fontSize: 22,
      lineHeight: 27,
      fontWeight: "800",
    },
    previewSubtitle: {
      marginTop: 5,
      color: palette.muted,
      fontSize: 12 * LANDING_TEXT_SCALE,
    },
    previewSteps: { marginTop: 8 },
    previewStep: {
      minHeight: 69,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderBottomWidth: 1,
      borderBottomColor: palette.border,
    },
    previewStepNumber: {
      width: 31,
      height: 31,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: palette.soft,
    },
    previewStepNumberText: {
      color: palette.primary,
      fontSize: 12 * LANDING_TEXT_SCALE,
      fontWeight: "800",
    },
    previewStepCopy: { flex: 1 },
    previewStepTitle: {
      color: palette.foreground,
      fontSize: 13 * LANDING_TEXT_SCALE,
      fontWeight: "700",
    },
    previewStepDescription: {
      marginTop: 3,
      color: palette.muted,
      fontSize: 11 * LANDING_TEXT_SCALE,
    },
    previewAction: {
      minHeight: 43,
      marginTop: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderRadius: 9,
      backgroundColor: palette.primary,
    },
    previewActionText: {
      color: "#FFFFFF",
      fontSize: 12 * LANDING_TEXT_SCALE,
      fontWeight: "700",
    },
    highlightsSection: {
      backgroundColor: palette.card,
      borderBottomWidth: 1,
      borderBottomColor: palette.border,
    },
    highlightsInner: {
      width: "100%",
      maxWidth: 1600,
      minHeight: 78,
      alignSelf: "center",
      paddingHorizontal: 24,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 20,
    },
    narrowHighlightsInner: {
      minHeight: 70,
      paddingHorizontal: 16,
      flexWrap: "wrap",
      justifyContent: "center",
      gap: 14,
    },
    highlight: { flexDirection: "row", alignItems: "center", gap: 9 },
    highlightTitle: {
      color: palette.foreground,
      fontSize: 13 * LANDING_TEXT_SCALE,
      fontWeight: "700",
    },
    section: { paddingHorizontal: 24, paddingVertical: 64 },
    softSection: { backgroundColor: palette.background },
    whiteSection: { backgroundColor: palette.card },
    sectionHeading: {
      width: "100%",
      maxWidth: 1552,
      alignSelf: "center",
      marginBottom: 25,
    },
    sectionTitle: {
      color: palette.foreground,
      fontSize: 29,
      lineHeight: 35,
      fontWeight: "800",
      letterSpacing: -0.6,
    },
    sectionSubtitle: {
      marginTop: 7,
      color: palette.muted,
      fontSize: 13 * LANDING_TEXT_SCALE,
      lineHeight: 20 * LANDING_TEXT_SCALE,
    },
    cardRow: {
      width: "100%",
      maxWidth: 1552,
      alignSelf: "center",
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      rowGap: 14,
    },
    stepCard: {
      minHeight: 182,
      position: "relative",
      padding: 17,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.card,
    },
    cardIcon: {
      width: 35,
      height: 35,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: palette.soft,
    },
    stepNumber: {
      position: "absolute",
      top: 16,
      right: 16,
      color: palette.subtle,
      fontSize: 20,
      fontWeight: "800",
    },
    cardTitle: {
      marginTop: 14,
      color: palette.foreground,
      fontSize: 14 * LANDING_TEXT_SCALE,
      lineHeight: 19 * LANDING_TEXT_SCALE,
      fontWeight: "800",
    },
    cardDescription: {
      marginTop: 7,
      color: palette.muted,
      fontSize: 11 * LANDING_TEXT_SCALE,
      lineHeight: 16 * LANDING_TEXT_SCALE,
    },
    featureCard: {
      minHeight: 147,
      padding: 18,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.card,
    },
    packageSectionInner: {
      width: "100%",
      maxWidth: 1552,
      alignSelf: "center",
      flexDirection: "row",
      alignItems: "center",
      gap: 38,
    },
    narrowPackageInner: {
      flexDirection: "column",
      alignItems: "stretch",
      gap: 22,
    },
    packageCopy: { flex: 1.1 },
    durationRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 9,
      marginTop: 21,
    },
    durationCard: {
      minWidth: 88,
      flex: 1,
      alignItems: "center",
      paddingHorizontal: 10,
      paddingVertical: 13,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.card,
    },
    durationTitle: {
      marginTop: 7,
      color: palette.foreground,
      fontSize: 12 * LANDING_TEXT_SCALE,
      fontWeight: "800",
    },
    durationHint: {
      marginTop: 3,
      color: palette.muted,
      fontSize: 9 * LANDING_TEXT_SCALE,
    },
    packageNote: {
      flex: 0.9,
      padding: 22,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: palette.primary,
      backgroundColor: palette.card,
    },
    packageNoteEyebrow: {
      color: palette.muted,
      fontSize: 9 * LANDING_TEXT_SCALE,
      fontWeight: "800",
      letterSpacing: 0.6,
    },
    packageNoteTitle: {
      marginTop: 8,
      color: palette.foreground,
      fontSize: 17 * LANDING_TEXT_SCALE,
      lineHeight: 23 * LANDING_TEXT_SCALE,
      fontWeight: "800",
    },
    packageNoteText: {
      marginTop: 8,
      color: palette.muted,
      fontSize: 11 * LANDING_TEXT_SCALE,
      lineHeight: 17 * LANDING_TEXT_SCALE,
    },
    featureGrid: {
      width: "100%",
      maxWidth: 1552,
      alignSelf: "center",
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      rowGap: 25,
    },
    featureRow: { width: "31.8%", flexDirection: "row", gap: 11 },
    narrowFeatureRow: { width: "100%" },
    smallCardIcon: {
      width: 34,
      height: 34,
      flexShrink: 0,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: palette.soft,
    },
    featureRowCopy: { flex: 1 },
    featureRowTitle: {
      color: palette.foreground,
      fontSize: 12 * LANDING_TEXT_SCALE,
      fontWeight: "800",
    },
    featureRowDescription: {
      marginTop: 4,
      color: palette.muted,
      fontSize: 10 * LANDING_TEXT_SCALE,
      lineHeight: 15 * LANDING_TEXT_SCALE,
    },
    faqInner: {
      width: "100%",
      maxWidth: 1552,
      alignSelf: "center",
      flexDirection: "row",
      gap: 40,
    },
    narrowFaqInner: { flexDirection: "column", gap: 20 },
    faqIntro: { flex: 1 },
    faqList: { flex: 1, gap: 8 },
    faqItem: {
      paddingHorizontal: 16,
      paddingVertical: 13,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.card,
    },
    faqQuestion: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    faqQuestionText: {
      flex: 1,
      color: palette.foreground,
      fontSize: 12 * LANDING_TEXT_SCALE,
      fontWeight: "700",
    },
    faqAnswer: {
      marginTop: 9,
      color: palette.muted,
      fontSize: 11 * LANDING_TEXT_SCALE,
      lineHeight: 17 * LANDING_TEXT_SCALE,
    },
    finalCta: {
      alignItems: "center",
      paddingHorizontal: 24,
      paddingVertical: 49,
      backgroundColor: palette.primary,
    },
    finalCtaTitle: {
      color: "#FFFFFF",
      fontSize: 30,
      fontWeight: "800",
      textAlign: "center",
    },
    finalCtaText: {
      marginTop: 8,
      color: palette.soft,
      fontSize: 13 * LANDING_TEXT_SCALE,
      textAlign: "center",
    },
    finalCtaButton: {
      minHeight: 42,
      marginTop: 20,
      paddingHorizontal: 23,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 9,
      backgroundColor: palette.card,
    },
    finalCtaButtonText: {
      color: palette.foreground,
      fontSize: 12 * LANDING_TEXT_SCALE,
      fontWeight: "800",
    },
    footer: {
      minHeight: 66,
      paddingHorizontal: 24,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: palette.card,
    },
    footerBrand: {
      color: palette.foreground,
      fontSize: 12 * LANDING_TEXT_SCALE,
      fontWeight: "800",
    },
    footerText: { color: palette.muted, fontSize: 11 * LANDING_TEXT_SCALE },
  });
}
