import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: "#4661F0" }}>
      <Tabs.Screen
        name="chats"
        options={{ title: "Chats", tabBarIcon: ({ color, size }) => <Ionicons name="chatbubbles" color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="contacts"
        options={{ title: "Contacts", tabBarIcon: ({ color, size }) => <Ionicons name="people" color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="calls"
        options={{ title: "Calls", tabBarIcon: ({ color, size }) => <Ionicons name="call" color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="meetings"
        options={{ title: "Meetings", tabBarIcon: ({ color, size }) => <Ionicons name="videocam" color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="calendar"
        options={{ title: "Calendar", tabBarIcon: ({ color, size }) => <Ionicons name="calendar" color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="reminders"
        options={{ title: "Reminders", tabBarIcon: ({ color, size }) => <Ionicons name="alarm" color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: "Profile", tabBarIcon: ({ color, size }) => <Ionicons name="person" color={color} size={size} /> }}
      />
    </Tabs>
  );
}
