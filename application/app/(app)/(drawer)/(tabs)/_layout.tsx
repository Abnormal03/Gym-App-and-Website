import { Tabs, useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import type { ComponentProps } from "react";
import { useTheme } from "../../../../src/hooks/useTheme";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const TAB_ICONS: Record<string, ComponentProps<typeof MaterialIcons>["name"]> = {
  index: "home",
  feed: "grid-view",
  bookings: "calendar-today",
  chats: "chat-bubble-outline",
  profile: "person-outline",
};

export default function TabsLayout() {
  const { theme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 1100;

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Tabs
        tabBar={(props) => <MemberTabBar {...props} isDesktop={isDesktop} />}
        screenOptions={{
          headerShown: false,
          animation: "fade",
        }}
      >
        <Tabs.Screen name="index" options={{ title: "Home", tabBarLabel: "Home" }} />
        <Tabs.Screen name="feed" options={{ title: "Feed", tabBarLabel: "Feed" }} />
        <Tabs.Screen name="feed/new" options={{ href: null }} />
        <Tabs.Screen name="bookings" options={{ title: "My Bookings", tabBarLabel: "Bookings" }} />
        <Tabs.Screen name="chats" options={{ title: "Chats", tabBarLabel: "Chats" }} />
        <Tabs.Screen name="profile" options={{ title: "Profile", tabBarLabel: "Profile" }} />
      </Tabs>

      {!isDesktop ? <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open fitness assistant"
        onPress={() => router.push("/chatbot")}
        style={[styles.chatbotButton, {
          backgroundColor: theme.primary,
          bottom: 72 + Math.max(insets.bottom, 8),
          right: 15,
        }]}
      >
        <MaterialIcons name="smart-toy" size={18} color="#FFFFFF" />
        <Text style={styles.chatbotButtonText}>Ask AI</Text>
      </Pressable> : null}
    </View>
  );
}

function MemberTabBar({ state, descriptors, navigation, isDesktop }: any) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  if (isDesktop) return null;

  return (
    <View style={styles.tabBarContainer} pointerEvents="box-none">
      <View
        style={[
          styles.tabBar,
          isDesktop && styles.desktopTabBar,
          {
            backgroundColor: theme.card,
            borderTopColor: theme.border,
            height: 62 + insets.bottom,
            paddingBottom: Math.max(insets.bottom, 8),
          },
        ]}
      >
       {state.routes.map((route: any, index: number) => {
        const { options } = descriptors[route.key];
        // The composer is a page opened from the feed, not a destination tab.
        // The custom tab bar must filter it itself; href: null alone does not
        // remove routes from the navigator state.
        if (options.href === null || route.name === "feed/new" || route.name === "new") return null;
        const focused = state.index === index;
        const label = typeof options.tabBarLabel === "string"
          ? options.tabBarLabel
          : options.title ?? route.name;
        const color = focused ? theme.primary : theme.muted;
        const onPress = () => {
          const event = navigation.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params);
          }
        };

        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={focused ? { selected: true } : {}}
            accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
            testID={options.tabBarButtonTestID}
            onPress={onPress}
            onLongPress={() => navigation.emit({ type: "tabLongPress", target: route.key })}
            style={styles.tabItem}
          >
            <MaterialIcons
              name={TAB_ICONS[route.name] ?? "circle"}
              size={21}
              color={color}
            />
            <Text numberOfLines={1} style={[styles.tabLabel, { color }]}>{label}</Text>
          </Pressable>
        );
       })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabBar: {
    width: "100%",
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-around",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 7,
  },
  tabBarContainer: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center" },
  desktopTabBar: { maxWidth: 1960 },
  tabItem: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 3,
    paddingTop: 1,
    paddingHorizontal: 2,
  },
  tabLabel: { fontSize: 12, fontWeight: "500" },
  chatbotButton: {
    position: "absolute",
    right: 15,
    minHeight: 38,
    borderRadius: 20,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    elevation: 4,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    zIndex: 10,
  },
  chatbotButtonText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
});
