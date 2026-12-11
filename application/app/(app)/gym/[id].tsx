// app/gym/[id].tsx
import {
  View,
  Text,
  ScrollView,
  Modal,
  Alert,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  StyleSheet,
  Pressable,
  Platform,
  Linking,
  useWindowDimensions,
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { useGymDetail } from "../../../src/hooks/useGymDetails";
import { useAvailability } from "../../../src/hooks/useAvailability";
import { useBookingStore } from "../../../src/store/booking.store";
import { useTheme } from "../../../src/hooks/useTheme";
import type { ThemePalette } from "../../../src/constants/colors";
import { Package } from "../../../src/types/gym.types";
import {
  generateCheckInTimes,
  getAvailableDurations,
  computeCheckOutTime,
  buildAvailabilitySlotEnd,
  buildSlotStart,
  formatDuration,
  formatTimeAmPm,
  getNextSevenDays,
  formatShortDay,
  formatDayNumber,
  isSameDay,
} from "../../../src/utils/timeSlots";
import { MaterialIcons } from "@expo/vector-icons";
import { GymDetailSkeleton } from "../../../src/components/gym/SkeletonLoading";
import { bookingTypography } from "../../../src/components/booking/bookingTypography";
import { getUserErrorMessage } from "../../../src/utils/apiError";

const { width } = Dimensions.get("window");
const PHOTO_HEIGHT = Math.round(width * 0.535);

const isOpenNow = (openingTime: string, closingTime: string) => {
  const toMinutes = (time: string) => {
    const [hours, minutes] = time.split(":").map(Number);
    return Number.isFinite(hours) && Number.isFinite(minutes)
      ? hours * 60 + minutes
      : null;
  };
  const opens = toMinutes(openingTime);
  const closes = toMinutes(closingTime);
  if (opens === null || closes === null) return false;
  const now = new Date();
  const current = now.getHours() * 60 + now.getMinutes();
  return opens <= closes
    ? current >= opens && current < closes
    : current >= opens || current < closes;
};

export default function GymDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const { width: viewportWidth } = useWindowDimensions();
  const desktopWeb = Platform.OS === "web" && viewportWidth >= 1100;
  const desktopPhotoHeight = Math.min(
    560,
    Math.max(260, Math.round(viewportWidth * 0.265)),
  );
  const gymId = Number(id);
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(drawer)/(tabs)");
  };

  const { gym, loading, error, refetch } = useGymDetail(gymId);
  const {
    availability,
    loading: availLoading,
    error: availabilityError,
    checkSlot,
    reset,
  } = useAvailability(gymId);
  const setBookingDetails = useBookingStore((s) => s.setBookingDetails);
  const resetPendingAddons = useBookingStore((s) => s.resetPendingAddons);

  const days = getNextSevenDays();

  // Selection state
  const [selectedDate, setSelectedDate] = useState<Date>(days[0]);
  const [selectedPackage, setSelectedPackage] = useState<Package | null>(null);
  const [checkInTime, setCheckInTime] = useState<string | null>(null);
  const [duration, setDuration] = useState<number | null>(null); // in hours
  const [bookingType, setBookingType] = useState<"SINGLE" | "GROUP">("SINGLE");
  const [headcount, setHeadcount] = useState(1);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const photoScrollerRef = useRef<ScrollView>(null);
  const [photoPageWidth, setPhotoPageWidth] = useState(width);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const openGallery = () => {
    setGalleryOpen(true);
  };

  const handlePackageChange = (pkg: Package) => {
    if (selectedPackage?.id === pkg.id) return;

    setSelectedPackage(pkg);
    if (pkg.maxGroupSize <= 1) {
      setBookingType("SINGLE");
      setHeadcount(1);
    } else {
      setHeadcount(2);
    }
  };

  // Derived values — only computed when dependencies are ready
  const checkOutTime =
    checkInTime && duration ? computeCheckOutTime(checkInTime, duration) : null;

  const availableDurations =
    gym && checkInTime
      ? getAvailableDurations(checkInTime, gym.closingTime)
      : [];

  const handleDateChange = (date: Date) => {
    setSelectedDate(date);
    setCheckInTime(null); // reset downstream selections
    setDuration(null);
    reset();
  };

  const handleCheckInChange = (time: string) => {
    setCheckInTime(time);
    setDuration(null); // reset duration and availability
    reset();
  };

  const handleDurationChange = (hours: number) => {
    if (!checkInTime) return;
    setDuration(hours);

    // Fire availability check immediately
    const slotStart = buildSlotStart(selectedDate, checkInTime);
    const slotEnd = buildAvailabilitySlotEnd(selectedDate, checkInTime, hours);
    checkSlot(slotStart, slotEnd);
  };

  const handleRetryAvailability = () => {
    if (!checkInTime || !duration) return;
    const slotStart = buildSlotStart(selectedDate, checkInTime);
    const slotEnd = buildAvailabilitySlotEnd(
      selectedDate,
      checkInTime,
      duration,
    );
    checkSlot(slotStart, slotEnd);
  };

  const openGymLocation = async () => {
    if (!gym) return;

    const hasCoordinates =
      typeof gym.latitude === "number" &&
      Number.isFinite(gym.latitude) &&
      typeof gym.longitude === "number" &&
      Number.isFinite(gym.longitude);
    if (!hasCoordinates) {
      Alert.alert("Location unavailable", "This gym does not have map coordinates yet.");
      return;
    }
    const query = String(gym.latitude) + "," + String(gym.longitude);
    const mapsUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query);

    try {
      await Linking.openURL(mapsUrl);
    } catch (error) {
      Alert.alert(
        "Unable to open map",
        getUserErrorMessage(error, "The gym location could not be opened. Please try again."),
      );
    }
  };

  const handleBookNow = async () => {
    if (!gym || !selectedPackage || !checkInTime || !duration || !checkOutTime)
      return;

    const slotStart = buildSlotStart(selectedDate, checkInTime);
    const slotEnd = buildAvailabilitySlotEnd(
      selectedDate,
      checkInTime,
      duration,
    );
    const expire = new Date();
    expire.setMinutes(expire.getMinutes() + 30);

    try {
      await resetPendingAddons();
      setBookingDetails({
        gymId: gym.id,
        gymName: gym.name,
        packageId: selectedPackage.id,
        packageName: selectedPackage.name,
        packagePrice: selectedPackage.price,
        slotStart,
        slotEnd,
        durationHours: duration,
        bookingType,
        headcount: bookingType === "GROUP" ? headcount : 1,
        expiresAt: expire.toISOString(),
      });

      router.push(
        bookingType === "GROUP"
          ? "/booking/new"
          : "/booking/customize/workout-style",
      );
    } catch (error) {
      Alert.alert(
        "Unable to start booking",
        getUserErrorMessage(error, "Your booking could not be started. Please try again."),
      );
    }
  };

  // ─── Derived UI flags ──────────────────────────────────────────────────────

  const canBook =
    selectedPackage !== null &&
    checkInTime !== null &&
    duration !== null &&
    availability !== null &&
    availability.withinOpeningHours !== false &&
    availability.available >= (bookingType === "GROUP" ? headcount : 1);

  // ─── Loading / Error ───────────────────────────────────────────────────────

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <GymDetailSkeleton theme={theme} />
      </View>
    );
  }

  if (!gym) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error ?? "Gym not found"}</Text>
        {error ? (
          <TouchableOpacity onPress={() => void refetch()} style={styles.retryBtn}>
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity onPress={goBack} style={styles.retryBtn}>
          <Text style={styles.retryText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const checkInTimes = generateCheckInTimes(gym.openingTime, gym.closingTime);
  const gymPhotos = Array.isArray(gym.photos)
    ? gym.photos
        .filter((photo): photo is string => typeof photo === "string")
        .map((photo) => photo.trim())
        .filter(Boolean)
    : [];
  const hasGymCoordinates =
    typeof gym.latitude === "number" && Number.isFinite(gym.latitude) &&
    typeof gym.longitude === "number" && Number.isFinite(gym.longitude);

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <View style={[styles.container, desktopWeb && styles.desktopPageRoot]}>
      <ScrollView contentContainerStyle={desktopWeb && styles.desktopScrollContent} showsVerticalScrollIndicator={false}>
        {error ? (
          <View style={styles.offlineNotice}>
            <Text style={[styles.offlineNoticeText, { color: theme.error }]}>
              Showing saved gym information. The latest update failed: {error}
            </Text>
            <TouchableOpacity accessibilityRole="button" onPress={() => void refetch()}>
              <Text style={[styles.offlineNoticeAction, { color: theme.primary }]}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        {desktopWeb ? (
          <Pressable accessibilityRole="link" onPress={() => router.navigate("/(drawer)/(tabs)/" as never)} style={styles.desktopBreadcrumb}>
            <MaterialIcons name="chevron-left" size={22} color={theme.muted} />
            <Text style={[styles.desktopBreadcrumbText, { color: theme.muted }]}>Home</Text>
          </Pressable>
        ) : null}
        <View style={[styles.desktopColumns, desktopWeb && styles.desktopColumnsActive]}>
          <View style={[styles.desktopInfoColumn, desktopWeb && styles.desktopInfoColumnActive]}>
        {/* ── Photo Carousel ── */}
        {gymPhotos.length > 0 ? (
          <View style={[styles.photoDeck, desktopWeb && styles.photoDeckDesktop, desktopWeb && { height: desktopPhotoHeight }]}>
            <ScrollView
              ref={photoScrollerRef}
              style={[styles.photoScroller, desktopWeb && styles.photoScrollerDesktop, desktopWeb && { height: desktopPhotoHeight }]}
              onLayout={(event) => {
                const measuredWidth = event.nativeEvent.layout.width;
                if (measuredWidth > 0) setPhotoPageWidth(measuredWidth);
              }}
              horizontal
              pagingEnabled
              nestedScrollEnabled
              directionalLockEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(event) => {
                const pageWidth = desktopWeb ? photoPageWidth : width;
                const index = Math.round(event.nativeEvent.contentOffset.x / Math.max(pageWidth, 1));
                setActivePhotoIndex(index);
              }}
            >
              {gymPhotos.map((photo, index) => (
                <ExpoImage
                  key={`${index}-${photo}`}
                  source={{ uri: photo }}
                  style={[styles.photo, desktopWeb && styles.photoDesktop, desktopWeb && { width: photoPageWidth, height: desktopPhotoHeight }]}
                  contentFit="cover"
                  accessibilityLabel={`${gym.name} photo ${index + 1}`}
                />
              ))}
            </ScrollView>
            <Pressable
              style={[styles.back, desktopWeb && styles.desktopBackHidden, { backgroundColor: theme.card }]}
              onPress={goBack}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <MaterialIcons
                name="arrow-back-ios"
                size={22}
                color={theme.foreground}
                style={{ left: 3 }}
              />
            </Pressable>
            {gymPhotos.length > 1 ? (
              <View style={styles.photoDeckFooter}>
                <View style={styles.photoIndicators} accessibilityElementsHidden>
                  {gymPhotos.map((_, index) => (
                    <View
                      key={index}
                      style={[
                        styles.photoIndicator,
                        index === activePhotoIndex && styles.photoIndicatorActive,
                      ]}
                    />
                  ))}
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={`See all ${gymPhotos.length} photos`}
                  onPress={openGallery}
                  style={styles.seePhotosButton}
                >
                  <MaterialIcons name="photo-library" size={20} color="#FFFFFF" />
                  <Text style={styles.seePhotosText}>See all photos</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        ) : (
          <View style={[styles.photoPlaceholder, desktopWeb && styles.photoPlaceholderDesktop, desktopWeb && { height: desktopPhotoHeight }]}>
            <Pressable
              style={[styles.back, desktopWeb && styles.desktopBackHidden, { backgroundColor: theme.card }]}
              onPress={goBack}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <MaterialIcons name="arrow-back-ios" size={22} color={theme.foreground} style={{ left: 3 }} />
            </Pressable>
            <Text style={styles.photoPlaceholderText}>No photos</Text>
          </View>
        )}
        {desktopWeb && gymPhotos.length > 0 ? <View style={styles.desktopThumbnails}>
          {gymPhotos.slice(0, 4).map((photo, index) => (
            <Pressable key={`${index}-${photo}`} accessibilityRole="button" accessibilityLabel={`Show photo ${index + 1}`} onPress={() => {
              setActivePhotoIndex(index);
              photoScrollerRef.current?.scrollTo({ x: index * photoPageWidth, animated: true });
            }} style={[styles.desktopThumbnail, index === activePhotoIndex && { borderColor: theme.primary, borderWidth: 2 }]}>
              <ExpoImage source={{ uri: photo }} style={styles.desktopThumbnailImage} contentFit="cover" />
            </Pressable>
          ))}
          {Array.from({ length: Math.max(0, 4 - gymPhotos.length) }).map((_, index) => <View key={`empty-${index}`} style={[styles.desktopThumbnail, { backgroundColor: theme.input }]}><MaterialIcons name="image" size={28} color={theme.muted} /></View>)}
        </View> : null}

        <Modal
          visible={galleryOpen}
          animationType="slide"
          presentationStyle="fullScreen"
          onRequestClose={() => setGalleryOpen(false)}
        >
          <View style={styles.galleryScreen}>
            <View style={styles.galleryHeader}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Close photo gallery"
                onPress={() => setGalleryOpen(false)}
                style={styles.galleryCloseButton}
              >
                <MaterialIcons name="close" size={26} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.galleryCount}>
                {activePhotoIndex + 1} / {gymPhotos.length}
              </Text>
              <View style={styles.galleryHeaderSpacer} />
            </View>
            <ScrollView
              style={styles.galleryScroller}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              contentOffset={{ x: activePhotoIndex * width, y: 0 }}
              onMomentumScrollEnd={(event) => {
                const index = Math.round(event.nativeEvent.contentOffset.x / width);
                setActivePhotoIndex(index);
              }}
            >
              {gymPhotos.map((photo, index) => (
                <View key={`${index}-${photo}`} style={styles.galleryPhotoPage}>
                  <ExpoImage
                    source={{ uri: photo }}
                    style={styles.galleryPhoto}
                    contentFit="contain"
                    accessibilityLabel={`${gym.name} photo ${index + 1}`}
                  />
                </View>
              ))}
            </ScrollView>
          </View>
        </Modal>

        <View style={[styles.content, desktopWeb && styles.desktopInfoContent]}>
          {/* ── Gym Info ── */}
          <View style={[styles.gymHeadingRow, desktopWeb && styles.desktopGymHeadingRow]}>
            <Text style={[styles.gymName, desktopWeb && styles.desktopGymName]}>{gym.name}</Text>
            <View
              style={[
                styles.openStatus,
                desktopWeb && styles.desktopOpenStatus,
                !isOpenNow(gym.openingTime, gym.closingTime) && styles.closedStatus,
              ]}
            >
              <Text
                style={[
                  styles.openStatusText,
                  desktopWeb && styles.desktopOpenStatusText,
                  !isOpenNow(gym.openingTime, gym.closingTime) && styles.closedStatusText,
                ]}
              >
                {isOpenNow(gym.openingTime, gym.closingTime) ? "Open now" : "Closed"}
              </Text>
            </View>
          </View>
          <View style={[styles.gymMetaRow, desktopWeb && styles.desktopGymMetaRow]}>
            {hasGymCoordinates ? (
              <TouchableOpacity
                accessibilityRole="link"
                accessibilityLabel={"Open " + gym.name + " in Google Maps"}
                onPress={() => void openGymLocation()}
                style={styles.gymMetaItem}
              >
                <MaterialIcons name="location-on" size={19} color={theme.muted} />
                <Text style={[styles.gymMetaText, desktopWeb && styles.desktopGymMetaText]} numberOfLines={1}>{gym.address}</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.gymMetaItem}>
                <MaterialIcons name="location-on" size={19} color={theme.muted} />
                <Text style={[styles.gymMetaText, desktopWeb && styles.desktopGymMetaText]} numberOfLines={1}>{gym.address}</Text>
              </View>
            )}
            <View style={styles.gymMetaItem}>
              <MaterialIcons name="schedule" size={19} color={theme.muted} />
              <Text style={[styles.gymMetaText, desktopWeb && styles.desktopGymMetaText]}>
                {formatTimeAmPm(gym.openingTime)} – {formatTimeAmPm(gym.closingTime)}
              </Text>
            </View>
            {desktopWeb ? (
              <View style={styles.gymMetaItem}>
                <MaterialIcons name="groups" size={19} color={theme.muted} />
                <Text style={[styles.gymMetaText, styles.desktopGymMetaText]}>Capacity {gym.capacity}</Text>
              </View>
            ) : null}
          </View>
          {!desktopWeb ? <Text style={styles.capacityText}>Capacity: {gym.capacity}</Text> : null}

          {gym.amenities.length > 0 && (
            <View style={[styles.section, desktopWeb && styles.desktopSection]}>
              <Text style={styles.amenitiesTitle}>Amenities</Text>
              <View style={styles.chipRow}>
                {gym.amenities.map((item) => (
                  <View key={item} style={[styles.amenityTag, desktopWeb && { backgroundColor: theme.soft }]}>
                    <Text
                      style={[
                        styles.amenityText,
                        desktopWeb && styles.desktopAmenityText,
                        desktopWeb && { color: theme.primary },
                      ]}
                    >
                      {item}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>
        </View>

        <View style={[desktopWeb && styles.desktopBookingCard, desktopWeb && { backgroundColor: theme.card, borderColor: theme.border }]}>
          {desktopWeb ? <Text style={[styles.desktopBookingTitle, { color: theme.foreground }]}>Book a session</Text> : null}
          <View style={[styles.content, desktopWeb && styles.desktopBookingContent]}>

          {/* ── Package Selection ── */}
          <View style={[styles.section, desktopWeb && styles.desktopSection]}>
            <Text style={[styles.sectionTitle, desktopWeb && styles.desktopSectionTitle]}>PACKAGE</Text>
            {!Array.isArray(gym.packages) ? (
              <View style={{ gap: 8 }}>
                <Text style={styles.emptyText}>Package information was missing from the gym response, so available prices could not be confirmed.</Text>
                <TouchableOpacity accessibilityRole="button" onPress={() => void refetch()}>
                  <Text style={{ color: theme.primary, fontWeight: "700" }}>Reload gym and packages</Text>
                </TouchableOpacity>
              </View>
            ) : !gym.packages.some((p) => p.isActive) ? (
              <Text style={styles.emptyText}>This gym has no active packages available right now.</Text>
            ) : (
              gym.packages
                ?.filter((p) => p.isActive)
                .map((pkg) => {
                  const isSelected = selectedPackage?.id === pkg.id;
                  return (
                    <TouchableOpacity
                      key={pkg.id}
                      onPress={() => handlePackageChange(pkg)}
                      style={[
                        styles.packageCard,
                        desktopWeb && styles.desktopPackageCard,
                        isSelected && styles.packageCardSelected,
                      ]}
                    >
                      <View style={styles.packageHeader}>
                        <Text style={[styles.packageName, desktopWeb && styles.desktopPackageName]}>{pkg.name}</Text>
                        <Text style={[styles.packagePrice, desktopWeb && styles.desktopPackagePrice]}>
                          ETB {pkg.price.toLocaleString()}
                        </Text>
                      </View>
                      <Text style={[styles.packageMeta, desktopWeb && styles.desktopPackageMeta]}>
                        {pkg.type.charAt(0).toUpperCase() + pkg.type.slice(1)}
                        {" · "}
                        {pkg.durationDays} day
                        {pkg.durationDays > 1 ? "s" : ""}
                      </Text>
                      {pkg.benefits ? (
                        <Text style={[styles.packageBenefits, desktopWeb && styles.desktopPackageMeta]}>
                          {pkg.benefits}
                        </Text>
                      ) : null}
                      {isSelected && !desktopWeb && (
                        <Text style={styles.selectedLabel}>✓ Selected</Text>
                      )}
                    </TouchableOpacity>
                  );
                })
            )}
          </View>

          {/* ── Booking type comes after package selection ── */}
          <View style={[styles.section, desktopWeb && styles.desktopSection]}>
            <Text style={[styles.sectionTitle, desktopWeb && styles.desktopSectionTitle]}>BOOKING TYPE</Text>
            <View style={styles.bookingTypeTrack}>
              {(["SINGLE", "GROUP"] as const).map((type) => {
                const selected = bookingType === type;
                const disabled =
                  type === "GROUP" &&
                  selectedPackage !== null &&
                  selectedPackage.maxGroupSize <= 1;
                return (
                  <TouchableOpacity
                    key={type}
                    accessibilityRole="radio"
                    accessibilityState={{ selected, disabled }}
                    disabled={disabled}
                    onPress={() => {
                      setBookingType(type);
                      if (type === "SINGLE") setHeadcount(1);
                      else setHeadcount((count) => Math.max(2, count));
                    }}
                    style={[
                      styles.bookingTypeOption,
                      desktopWeb && styles.desktopBookingTypeOption,
                      selected && styles.bookingTypeChipSelected,
                      disabled && styles.disabled,
                    ]}
                  >
                    <Text
                      style={[
                        styles.bookingTypeText,
                        desktopWeb && styles.desktopFieldText,
                        selected && styles.selectedChipText,
                      ]}
                    >
                      {type === "SINGLE" ? "Individual" : "Group"}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {bookingType === "GROUP" && (
              <View style={styles.headcountRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.headcountTitle}>
                    People in your group
                  </Text>
                  <Text style={styles.headcountHint}>
                    {selectedPackage?.id
                      ? `Maximum - ${selectedPackage.maxGroupSize} people.`
                      : "Maximim Group size will be determined after you select a package."}
                  </Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Remove one person"
                  disabled={headcount === 2}
                  onPress={() =>
                    setHeadcount((count) => Math.max(2, count - 1))
                  }
                  style={styles.countButton}
                >
                  <Text style={styles.countButtonText}>−</Text>
                </TouchableOpacity>
                <Text style={styles.headcountValue}>{headcount}</Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Add one person"
                  disabled={
                    headcount >=
                    (selectedPackage
                      ? selectedPackage?.maxGroupSize
                      : (availability?.available ?? gym.capacity))
                  }
                  onPress={() => setHeadcount((count) => count + 1)}
                  style={styles.countButton}
                >
                  <Text style={styles.countButtonText}>+</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* ── Date Selection ── */}
          <View style={[styles.section, desktopWeb && styles.desktopSection]}>
            <Text style={[styles.sectionTitle, desktopWeb && styles.desktopSectionTitle]}>DATE</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={desktopWeb ? styles.desktopDayRow : undefined}>
              {days.map((day, i) => {
                const isSelected = isSameDay(day, selectedDate);
                return (
                  <TouchableOpacity
                    key={i}
                    onPress={() => handleDateChange(day)}
                    style={[
                      styles.dayChip,
                      desktopWeb && styles.desktopDayChip,
                      isSelected && styles.dayChipSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayLabel,
                        desktopWeb && styles.desktopDayLabel,
                        isSelected && styles.selectedChipText,
                      ]}
                    >
                      {formatShortDay(day)}
                    </Text>
                    <Text
                      style={[
                        styles.dayNumber,
                        desktopWeb && styles.desktopDayNumber,
                        isSelected && styles.selectedChipText,
                      ]}
                    >
                      {formatDayNumber(day)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* ── Check-in Time ── */}
          <View style={[styles.section, desktopWeb && styles.desktopSection]}>
            <Text style={[styles.timeSectionTitle, desktopWeb && styles.desktopSectionTitle]}>{desktopWeb ? "CHECK-IN TIME" : "Check-in Time"}</Text>
            {desktopWeb ? (
              <ScrollView
                accessibilityLabel="Available check-in times. Scroll to see more."
                nestedScrollEnabled
                showsVerticalScrollIndicator={false}
                style={styles.desktopTimeScroll}
                contentContainerStyle={styles.desktopTimeGrid}
              >
                {checkInTimes.map((time) => {
                  const isSelected = checkInTime === time;
                  return (
                    <TouchableOpacity
                      key={time}
                      onPress={() => handleCheckInChange(time)}
                      style={[styles.timeChip, styles.desktopTimeChip, isSelected && styles.timeChipSelected]}
                    >
                      <Text style={[styles.timeText, desktopWeb && styles.desktopFieldText, isSelected && styles.selectedChipText]}>
                        {formatTimeAmPm(time)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : (["AM", "PM"] as const).map((period) => {
              const periodTimes = checkInTimes.filter((time) =>
                period === "AM"
                  ? Number(time.slice(0, 2)) < 12
                  : Number(time.slice(0, 2)) >= 12,
              );
              if (periodTimes.length === 0) return null;
              return (
                <View key={period} style={styles.timePeriodGroup}>
                  <Text style={styles.timePeriodLabel}>{period}</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {periodTimes.map((time) => {
                      const isSelected = checkInTime === time;
                      return (
                        <TouchableOpacity
                          key={time}
                          onPress={() => handleCheckInChange(time)}
                          style={[styles.timeChip, isSelected && styles.timeChipSelected]}
                        >
                          <Text style={[styles.timeText, isSelected && styles.selectedChipText]}>
                            {formatTimeAmPm(time)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              );
            })}
          </View>

          {/* ── Duration — only appears after check-in is selected ── */}
          {checkInTime && (
            <View style={[styles.section, desktopWeb && styles.desktopSection]}>
              <View style={styles.sectionTitleRow}>
                <Text style={[styles.sectionTitle, desktopWeb && styles.desktopSectionTitle]}>Duration</Text>
                <Text style={[styles.sectionHint, desktopWeb && styles.desktopSectionHint]}>
                  Max {formatDuration(4)} per visit
                </Text>
              </View>

              <View style={styles.chipRow}>
                {availableDurations.map((hrs) => {
                  const isSelected = duration === hrs;
                  return (
                    <TouchableOpacity
                      key={hrs}
                      onPress={() => handleDurationChange(hrs)}
                      style={[
                        styles.durationChip,
                        isSelected && styles.durationChipSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.durationText,
                          desktopWeb && styles.desktopFieldText,
                          isSelected && styles.selectedChipText,
                        ]}
                      >
                        {formatDuration(hrs)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Checkout time summary — shows once duration is picked */}
              {checkOutTime && (
                <View style={styles.timeSummary}>
                  <View style={styles.timeSummaryItem}>
                    <Text style={[styles.timeSummaryLabel, desktopWeb && styles.desktopSectionHint]}>Check-in</Text>
                    <Text style={[styles.timeSummaryValue, desktopWeb && styles.desktopFieldText]}>{formatTimeAmPm(checkInTime)}</Text>
                  </View>
                  <Text style={styles.timeSummaryArrow}>→</Text>
                  <View style={styles.timeSummaryItem}>
                    <Text style={[styles.timeSummaryLabel, desktopWeb && styles.desktopSectionHint]}>Checkout</Text>
                    <Text style={[styles.timeSummaryValue, desktopWeb && styles.desktopFieldText]}>{formatTimeAmPm(checkOutTime)}</Text>
                  </View>
                  <View style={styles.timeSummaryItem}>
                    <Text style={[styles.timeSummaryLabel, desktopWeb && styles.desktopSectionHint]}>Duration</Text>
                    <Text style={[styles.timeSummaryValue, desktopWeb && styles.desktopFieldText]}>
                      {formatDuration(duration!)}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* ── Availability Result ── */}
          {checkInTime && duration && (
            <View style={[styles.section, desktopWeb && styles.desktopSection]}>
              {availLoading ? (
                <View style={styles.availabilityBadge}>
                  <ActivityIndicator size="small" color="#555" />
                  <Text style={[styles.availabilityText, desktopWeb && styles.desktopFieldText]}>
                    Checking availability...
                  </Text>
                </View>
              ) : availabilityError ? (
                <View style={styles.availabilityError}>
                  <Text style={styles.availabilityErrorText}>
                    {availabilityError}
                  </Text>
                  <TouchableOpacity
                    onPress={handleRetryAvailability}
                    style={styles.availabilityRetryBtn}
                  >
                    <Text style={styles.availabilityRetryText}>Retry</Text>
                  </TouchableOpacity>
                </View>
              ) : availability ? (
                <View
                  style={[
                    styles.availabilityBadge,
                    availability.available === 0 && styles.availabilityFull,
                  ]}
                >
                  <Text style={styles.availabilityText}>
                    {availability.withinOpeningHours === false
                      ? "❌  This time is outside the gym's opening hours"
                      : availability.available === 0
                        ? "❌  This slot is fully booked — pick a different time or date"
                      : `✅  ${availability.available} of ${availability.capacity} spots available`}
                  </Text>
                </View>
              ) : null}
            </View>
          )}

          {desktopWeb ? (
            <View style={styles.desktopContinueSection}>
              <View style={[styles.footerTotal, styles.desktopFooterTotal]}>
                <Text style={[styles.footerTotalLabel, styles.desktopFooterTotalLabel]}>Total</Text>
                <Text style={[styles.footerTotalValue, styles.desktopFooterTotalValue]}>
                  {selectedPackage && bookingType === "SINGLE" ? `ETB ${selectedPackage.price.toLocaleString()}` : selectedPackage ? "At checkout" : "—"}
                </Text>
              </View>
              <TouchableOpacity onPress={availabilityError ? handleRetryAvailability : handleBookNow} disabled={!canBook && !availabilityError} style={[styles.bookBtn, styles.desktopBookButton, !canBook && !availabilityError && styles.bookBtnDisabled]}>
                <Text style={[styles.bookBtnText, desktopWeb && styles.desktopButtonText]}>{availabilityError ? "Retry" : "Continue"}</Text>
              </TouchableOpacity>
            </View>
          ) : <View style={{ height: 110 }} />}
          </View>
        </View>
        </View>
      </ScrollView>

      {/* ── Fixed Book Now Footer ── */}
      <View style={[styles.footer, desktopWeb && styles.desktopFooterHidden]}>
        <View style={styles.footerTotal}>
          <Text style={styles.footerTotalLabel}>Total</Text>
          <Text style={styles.footerTotalValue}>
            {selectedPackage && bookingType === "SINGLE"
              ? `ETB ${selectedPackage.price.toLocaleString()}`
              : selectedPackage
                ? "At checkout"
                : "—"}
          </Text>
        </View>
        <TouchableOpacity
          onPress={availabilityError ? handleRetryAvailability : handleBookNow}
          disabled={!canBook && !availabilityError}
          style={[
            styles.bookBtn,
            !canBook && !availabilityError && styles.bookBtnDisabled,
          ]}
        >
          <Text style={styles.bookBtnText}>
            {availabilityError ? "Retry" : "Continue"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const createStyles = (theme: ThemePalette) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    desktopPageRoot: { flex: 1 },
    desktopScrollContent: { width: "84%", maxWidth: 1440, alignSelf: "center", paddingHorizontal: 0, paddingTop: 10, paddingBottom: 48 },
    desktopBreadcrumb: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", marginBottom: 4, paddingVertical: 4 },
    desktopBreadcrumbText: { ...bookingTypography.caption, fontWeight: "600" },
    desktopColumns: { width: "100%" },
    desktopColumnsActive: { flexDirection: "row", alignItems: "flex-start", gap: 24 },
    desktopInfoColumn: { width: "100%" },
    desktopInfoColumnActive: { flex: 1, minWidth: 0 },
    desktopBookingCard: { width: "33%", minWidth: 300, maxWidth: 500, flexShrink: 0, borderWidth: 1, borderRadius: 14, paddingTop: 8, paddingHorizontal: 16, paddingBottom: 8, ...(Platform.OS === "web" ? { position: "sticky", top: 88 } as any : {}) },
    desktopBookingTitle: { ...bookingTypography.sectionTitle, marginBottom: 4 },
    desktopBookingContent: { paddingHorizontal: 0, paddingTop: 3, paddingBottom: 0 },
    desktopContinueSection: { marginTop: 14, borderTopWidth: 1, borderTopColor: theme.border, paddingTop: 10, gap: 10 },
    desktopFooterTotal: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minWidth: 0 },
    desktopBookButton: { paddingVertical: 10, borderRadius: 10 },
    desktopFooterHidden: { display: "none" },
    desktopInfoContent: { paddingHorizontal: 2, paddingTop: 18, paddingBottom: 16 },
    photoDeckDesktop: { width: "100%", height: 430, borderRadius: 14, overflow: "hidden" },
    photoScrollerDesktop: { width: "100%", height: 430 },
    photoDesktop: { width: "100%", height: 430, backgroundColor: theme.skeleton },
    desktopPackageCard: { minHeight: 54, justifyContent: "center", paddingVertical: 6, paddingHorizontal: 12, marginBottom: 0, borderRadius: 10 },
    desktopGymHeadingRow: { alignItems: "center", marginBottom: 4 },
    desktopGymName: { ...bookingTypography.pageTitle, fontWeight: "800" },
    desktopOpenStatus: { paddingHorizontal: 10, paddingVertical: 5 },
    desktopOpenStatusText: { ...bookingTypography.caption, fontWeight: "600" },
    desktopGymMetaRow: { gap: 12, marginTop: 10 },
    desktopGymMetaText: { ...bookingTypography.secondary },
    desktopSection: { marginTop: 6 },
    desktopSectionTitle: { ...bookingTypography.label, marginBottom: 4 },
    desktopPackageName: { ...bookingTypography.secondary, fontWeight: "600" },
    desktopPackagePrice: { ...bookingTypography.secondary, fontWeight: "700" },
    desktopPackageMeta: { ...bookingTypography.caption },
    desktopDayRow: { gap: 4 },
    desktopDayChip: { width: 42, flexShrink: 0, marginRight: 0, paddingHorizontal: 2, paddingVertical: 5, borderRadius: 10 },
    desktopDayLabel: { ...bookingTypography.caption, marginBottom: 1 },
    desktopDayNumber: { fontSize: 14, lineHeight: 18, fontWeight: "700" },
    desktopFieldText: { ...bookingTypography.secondary },
    desktopBookingTypeOption: { paddingVertical: 9 },
    desktopSectionHint: { ...bookingTypography.caption },
    desktopButtonText: { ...bookingTypography.button },
    desktopFooterTotalLabel: { ...bookingTypography.secondary },
    desktopFooterTotalValue: { ...bookingTypography.sectionTitle, fontWeight: "800" },
    desktopAmenityText: { ...bookingTypography.caption },
    desktopTimeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    desktopTimeScroll: { maxHeight: 76, flexGrow: 0 },
    desktopTimeChip: { width: "31.5%", minHeight: 34, justifyContent: "center", borderRadius: 18, marginRight: 0, paddingHorizontal: 4, paddingVertical: 6 },
    desktopBackHidden: { display: "none" },
    photoPlaceholderDesktop: { width: "100%", height: 430, borderRadius: 24 },
    desktopThumbnails: { flexDirection: "row", gap: 12, marginTop: 12 },
    desktopThumbnail: { flex: 1, height: 70, alignItems: "center", justifyContent: "center", overflow: "hidden", borderRadius: 10, backgroundColor: theme.input, borderColor: "transparent" },
    desktopThumbnailImage: { width: "100%", height: "100%" },
    offlineNotice: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      flexWrap: "wrap",
      gap: 10,
      paddingHorizontal: 16,
      paddingVertical: 8,
    },
    offlineNoticeText: { textAlign: "center", flexShrink: 1 },
    offlineNoticeAction: { fontWeight: "700" },

    centered: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },
    errorText: {
      fontSize: 16,
      color: theme.error,
      textAlign: "center",
      marginBottom: 16,
    },
    retryBtn: {
      backgroundColor: theme.primary,
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: 8,
    },
    retryText: { color: theme.card, fontWeight: "600" },

    //back buttton
    back: {
      position: "absolute",
      top: Platform.OS === "web" ? 10 : 30,
      left: Platform.OS === "web" ? 10 : 20,
      zIndex: 100,
      height: 40,
      width: 40,
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 20,
    },

    // Photos
    photoDeck: { width, height: PHOTO_HEIGHT, position: "relative" },
    photoScroller: { width, height: PHOTO_HEIGHT },
    photo: { width, height: PHOTO_HEIGHT, backgroundColor: theme.skeleton },
    photoDeckFooter: {
      position: "absolute",
      left: 16,
      right: 16,
      bottom: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    photoIndicators: { flexDirection: "row", alignItems: "center", gap: 5 },
    photoIndicator: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: "rgba(255,255,255,0.6)",
    },
    photoIndicatorActive: {
      width: 18,
      backgroundColor: "#FFFFFF",
    },
    seePhotosButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: "#111827",
      borderRadius: 24,
      paddingHorizontal: 16,
      paddingVertical: 11,
    },
    seePhotosText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
    galleryScreen: { flex: 1, backgroundColor: "#05070B" },
    galleryHeader: {
      height: 64,
      paddingHorizontal: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    galleryCloseButton: { width: 40, height: 40, justifyContent: "center" },
    galleryCount: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
    galleryHeaderSpacer: { width: 40 },
    galleryScroller: { flex: 1 },
    galleryPhotoPage: {
      width,
      height: Dimensions.get("window").height - 64,
      alignItems: "center",
      justifyContent: "center",
    },
    galleryPhoto: { width, height: Dimensions.get("window").height - 64 },
    photoPlaceholder: {
      width,
      height: PHOTO_HEIGHT,
      backgroundColor: theme.input,
      justifyContent: "center",
      alignItems: "center",
    },
    photoPlaceholderText: { color: theme.subtle },

    // Content
    content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20 },
    gymHeadingRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    gymName: {
      fontSize: 24,
      fontWeight: "700",
      color: theme.foreground,
      flex: 1,
    },
    openStatus: {
      borderRadius: 22,
      paddingHorizontal: 14,
      paddingVertical: 7,
      backgroundColor: theme.success + "22",
    },
    closedStatus: { backgroundColor: theme.error + "22" },
    openStatusText: { color: theme.success, fontSize: 14, fontWeight: "600" },
    closedStatusText: { color: theme.error },
    gymMetaRow: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 14,
      marginTop: 7,
    },
    gymMetaItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      maxWidth: "100%",
    },
    gymMetaText: {
      color: theme.muted,
      fontSize: 14,
    },
    capacityText: { color: theme.muted, fontSize: 12, marginTop: 5 },

    // Section
    section: { marginTop: 22 },
    sectionTitleRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 12,
    },
    sectionTitle: {
      fontSize: 13,
      fontWeight: "700",
      letterSpacing: 0.5,
      color: theme.muted,
      marginBottom: 10,
    },
    amenitiesTitle: {
      fontSize: 16,
      fontWeight: "600",
      color: theme.foreground,
      marginBottom: 12,
    },
    timeSectionTitle: {
      fontSize: 16,
      fontWeight: "600",
      color: theme.foreground,
      marginBottom: 12,
    },
    sectionHint: { fontSize: 12, color: theme.subtle },
    emptyText: { color: theme.subtle, fontSize: 14 },

    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    bookingTypeTrack: {
      flexDirection: "row",
      padding: 4,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 18,
      backgroundColor: theme.card,
      gap: 4,
    },
    bookingTypeOption: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    bookingTypeText: {
      fontSize: 15,
      color: theme.foreground,
      fontWeight: "600",
    },
    bookingTypeChipSelected: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    disabled: { opacity: 0.5 },
    headcountRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginTop: 14,
      borderRadius: 12,
      padding: 14,
      backgroundColor: theme.input,
    },
    headcountTitle: {
      color: theme.foreground,
      fontSize: 14,
      fontWeight: "600",
    },
    headcountHint: { color: theme.muted, fontSize: 12, marginTop: 3 },
    headcountValue: {
      color: theme.foreground,
      fontSize: 16,
      fontWeight: "700",
      minWidth: 20,
      textAlign: "center",
    },
    countButton: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: theme.card,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.border,
    },
    countButtonText: {
      color: theme.foreground,
      fontSize: 20,
      fontWeight: "700",
    },

    // Amenities
    amenityTag: {
      backgroundColor: "#e8f5e9",
      borderRadius: 16,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    amenityText: { fontSize: 13, color: "#2e7d32", fontWeight: "500" },

    // Package cards
    packageCard: {
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 18,
      paddingHorizontal: 16,
      paddingVertical: 14,
      marginBottom: 12,
      backgroundColor: theme.card,
    },
    packageCardSelected: {
      borderColor: theme.primary,
      backgroundColor: theme.card,
      borderWidth: 2,
    },
    packageHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 4,
    },
    packageName: { fontSize: 16, fontWeight: "600", color: theme.foreground },
    packagePrice: { fontSize: 16, fontWeight: "700", color: theme.primary },
    packageMeta: { fontSize: 13, color: theme.muted, marginBottom: 4 },
    packageBenefits: { fontSize: 13, color: theme.muted, marginTop: 4 },
    selectedLabel: {
      marginTop: 8,
      fontSize: 13,
      fontWeight: "600",
      color: theme.success,
    },

    // Date chips
    dayChip: {
      alignItems: "center",
      paddingHorizontal: 8,
      paddingVertical: 12,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.border,
      marginRight: 8,
      width: Math.max(48, (width - 80) / 6),
    },
    dayChipSelected: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    dayLabel: { fontSize: 12, color: theme.foreground, marginBottom: 2 },
    dayNumber: { fontSize: 18, fontWeight: "700", color: theme.foreground },
    selectedChipText: { color: "#FFFFFF" },

    // Check-in time chips
    timePeriodGroup: { marginBottom: 12, gap: 7 },
    timePeriodLabel: {
      color: theme.muted,
      fontSize: 12,
      fontWeight: "700",
      letterSpacing: 0.5,
    },
    timeChip: {
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.border,
      marginRight: 8,
      alignItems: "center",
      backgroundColor: theme.background,
    },
    timeChipSelected: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    timeText: { fontSize: 14, color: theme.foreground, fontWeight: "500" },

    // Duration chips
    durationChip: {
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: "center",
    },
    durationChipSelected: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    durationText: { fontSize: 14, color: theme.foreground, fontWeight: "500" },

    // Time summary card
    timeSummary: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.input,
      borderRadius: 12,
      padding: 16,
      marginTop: 16,
    },
    timeSummaryItem: { alignItems: "center" },
    timeSummaryLabel: { fontSize: 11, color: theme.subtle, marginBottom: 4 },
    timeSummaryValue: {
      fontSize: 16,
      fontWeight: "700",
      color: theme.foreground,
    },
    timeSummaryArrow: { fontSize: 18, color: theme.subtle },

    // Availability
    availabilityBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: theme.input,
      borderRadius: 10,
      padding: 14,
    },
    availabilityFull: { backgroundColor: theme.background },
    availabilityText: {
      fontSize: 14,
      fontWeight: "500",
      color: theme.foreground,
      flex: 1,
    },
    availabilityError: {
      backgroundColor: theme.input,
      borderRadius: 10,
      padding: 14,
      gap: 10,
      alignSelf: "center",
    },
    availabilityErrorText: {
      fontSize: 14,
      fontWeight: "500",
      color: theme.error,
    },
    availabilityRetryBtn: {
      alignSelf: "center",
      backgroundColor: theme.primary,
      borderRadius: 8,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    availabilityRetryText: { color: theme.card, fontWeight: "600" },

    // Footer
    footer: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      backgroundColor: theme.card,
      padding: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
    footerTotal: { minWidth: 92 },
    footerTotalLabel: { color: theme.muted, fontSize: 13, marginBottom: 2 },
    footerTotalValue: { color: theme.foreground, fontSize: 18, fontWeight: "700" },
    bookBtn: {
      flex: 1,
      backgroundColor: theme.primary,
      borderRadius: 18,
      paddingVertical: 19,
      paddingHorizontal: 10,
      alignItems: "center",
    },
    bookBtnDisabled: { backgroundColor: theme.subtle },
    bookBtnText: { color: theme.card, fontSize: 16, fontWeight: "600" },
  });
