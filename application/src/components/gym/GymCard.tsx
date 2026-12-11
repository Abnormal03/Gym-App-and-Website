import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import type { PressableProps, StyleProp, ViewStyle } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import type { Gym } from "../../types/gym.types";
import type { ThemePalette } from "../../constants/colors";

interface Props {
  gym: Gym;
  theme: ThemePalette;
  onPress: PressableProps["onPress"];
  containerStyle?: StyleProp<ViewStyle>;
  wide?: boolean;
  isDark?: boolean;
}

export function isGymTwentyFourSeven(gym: Pick<Gym, "openingTime" | "closingTime">) {
  return gym.openingTime === "00:00" && gym.closingTime === "23:59";
}

export function isGymOpenNow(
  gym: Pick<Gym, "openingTime" | "closingTime">,
  now = new Date(),
) {
  if (isGymTwentyFourSeven(gym)) return true;

  const [openHour, openMinute] = (gym.openingTime ?? "").split(":").map(Number);
  const [closeHour, closeMinute] = (gym.closingTime ?? "").split(":").map(Number);
  if (![openHour, openMinute, closeHour, closeMinute].every(Number.isFinite)) {
    return false;
  }

  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Addis_Ababa",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const currentHour = Number(time.find((part) => part.type === "hour")?.value);
  const currentMinute = Number(time.find((part) => part.type === "minute")?.value);
  const currentMinutes = currentHour * 60 + currentMinute;
  const openingMinutes = openHour * 60 + openMinute;
  const closingMinutes = closeHour * 60 + closeMinute;

  // The backend currently accepts same-day hours where opening is before closing.
  return openingMinutes < closingMinutes &&
    currentMinutes >= openingMinutes &&
    currentMinutes < closingMinutes;
}

function getMonthlyPrice(gym: Gym) {
  const monthlyPackage = gym.packages?.find(
    (gymPackage) => gymPackage.type === "monthly" || gymPackage.durationDays === 30,
  );
  if (!monthlyPackage || !Number.isFinite(Number(monthlyPackage.price))) return null;

  return `ETB ${Number(monthlyPackage.price).toLocaleString("en-US")} / month`;
}

export function GymCard({ gym, theme, onPress, containerStyle, wide = false, isDark }: Props) {
  const darkTheme = isDark ?? theme.background === "#0B0F16";
  const isOpen = isGymOpenNow(gym);
  const monthlyPrice = getMonthlyPrice(gym);
  const amenities = gym.amenities?.filter(Boolean).slice(0, 3) ?? [];
  const photoUri = gym.photos?.find((photo) => typeof photo === "string" && photo.trim());
  const badgeBg = darkTheme
    ? isOpen ? "#063A2A" : "#4A1F1C"
    : isOpen ? "#DDF5E8" : "#FDECEC";
  const badgeText = darkTheme
    ? isOpen ? "#57E6A3" : "#FF8278"
    : isOpen ? "#13734B" : "#C62828";

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`View ${gym.name}, ${gym.address}`}
      style={({ pressed }) => [styles.pressable, containerStyle, pressed && styles.pressed]}
    >
      <View style={[styles.card, wide && styles.wideCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={[styles.photoWrap, wide && styles.widePhotoWrap, { backgroundColor: theme.skeleton }]}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.photo} resizeMode="cover" />
          ) : (
            <MaterialIcons name="fitness-center" size={28} color={theme.muted} />
          )}
          <View style={[styles.openBadge, wide && styles.wideOpenBadge, { backgroundColor: badgeBg }]}>
            <Text style={[styles.openText, wide && styles.wideOpenText, { color: badgeText }]}>
              {isOpen ? "Open now" : "Closed"}
            </Text>
          </View>
        </View>

        <View style={[styles.cardInfo, wide && styles.wideCardInfo]}>
          <Text numberOfLines={1} style={[styles.gymName, wide && styles.wideGymName, { color: theme.foreground }]}>
            {gym.name}
          </Text>
          <View style={styles.addressRow}>
            <MaterialIcons name="place" size={14} color={theme.muted} />
            <Text numberOfLines={1} style={[styles.address, wide && styles.wideAddress, { color: theme.muted }]}>
              {gym.address}
            </Text>
          </View>

          {amenities.length > 0 ? (
            <View style={styles.amenities}>
              {amenities.map((amenity) => (
                <View key={amenity} style={[styles.amenityChip, wide && styles.wideAmenityChip, { backgroundColor: `${theme.primary}16` }]}>
                  <Text numberOfLines={1} style={[styles.amenityText, wide && styles.wideAmenityText, { color: theme.primary }]}>
                    {amenity}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          <View style={[styles.cardFooter, wide && styles.wideCardFooter, { borderTopColor: theme.border }]}>
            <Text style={[styles.capacity, wide && styles.wideCapacity, { color: theme.muted }]}>
              Capacity {gym.capacity}
            </Text>
            {monthlyPrice ? (
              <Text numberOfLines={1} style={[styles.price, wide && styles.widePrice, { color: theme.primary }]}>
                {monthlyPrice}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: { borderRadius: 18 },
  pressed: { opacity: 0.92 },
  card: {
    overflow: "hidden",
    borderRadius: 18,
    borderWidth: 1,
  },
  wideCard: { flex: 1 },
  photoWrap: {
    height: 164,
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  widePhotoWrap: { height: 176 },
  photo: { width: "100%", height: "100%" },
  openBadge: {
    position: "absolute",
    top: 12,
    left: 12,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 18,
  },
  wideOpenBadge: { top: 12, left: 12, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 16 },
  openText: { fontSize: 13, fontWeight: "600" },
  wideOpenText: { fontSize: 12 },
  cardInfo: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 },
  wideCardInfo: { flex: 1, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 4 },
  gymName: { fontSize: 18, lineHeight: 24, fontWeight: "700" },
  wideGymName: { fontSize: 17, lineHeight: 23 },
  addressRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4 },
  address: { flex: 1, fontSize: 14, lineHeight: 19 },
  wideAddress: { fontSize: 13, lineHeight: 18 },
  amenities: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  amenityChip: { maxWidth: "48%", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16 },
  wideAmenityChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14 },
  amenityText: { fontSize: 13, fontWeight: "500" },
  wideAmenityText: { fontSize: 12 },
  cardFooter: {
    minHeight: 44,
    marginTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  wideCardFooter: { minHeight: 44, marginTop: "auto" as any, paddingTop: 4 },
  capacity: { fontSize: 14 },
  wideCapacity: { fontSize: 13 },
  price: { flexShrink: 1, fontSize: 14, fontWeight: "700", textAlign: "right" },
  widePrice: { fontSize: 13 },
});
