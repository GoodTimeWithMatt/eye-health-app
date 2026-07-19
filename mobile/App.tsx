import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";

const API_BASE_URL = "http://10.0.0.106:8000";
// 실제 폰에서 테스트할 때는 localhost가 안 됩니다.
// 같은 Wi-Fi에서 테스트하려면 예: "http://192.168.0.12:8000"
// 배포 후에는 예: "https://your-backend.onrender.com"

type SurveyQuestion = {
  key: string;
  section: string;
  question: string;
  type: "radio" | "multiselect";
  options: string[];
};

type Risk = {
  score: number;
  level: string;
  emoji: string;
  by_category: Record<string, number>;
  triggered: string[];
};

type Result = {
  risk: Risk;
  advice: string;
  daily_quote: {
    theme: string;
    text: string;
  };
  recommended_quote_theme: string;
};

type Step = "intro" | "survey" | "result";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export default function App() {
  const [step, setStep] = useState<Step>("intro");
  const [questions, setQuestions] = useState<SurveyQuestion[]>([]);
  const [responses, setResponses] = useState<Record<string, any>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE_URL}/survey-questions`)
      .then((res) => res.json())
      .then((data) => setQuestions(data.questions))
      .catch((err) => {
        console.error(err);
        Alert.alert("Error", "Could not load survey questions.");
      });
  }, []);

  const sections = useMemo(() => {
    const grouped: Record<string, SurveyQuestion[]> = {};
    for (const q of questions) {
      if (!grouped[q.section]) grouped[q.section] = [];
      grouped[q.section].push(q);
    }
    return grouped;
  }, [questions]);

  const selectRadio = (key: string, value: string) => {
    setResponses((prev) => ({ ...prev, [key]: value }));
  };

  const toggleMulti = (key: string, value: string) => {
    setResponses((prev) => {
      const current: string[] = prev[key] || [];
      const exists = current.includes(value);
      const next = exists
        ? current.filter((x) => x !== value)
        : [...current, value];
      return { ...prev, [key]: next };
    });
  };

  const validate = () => {
    for (const q of questions) {
      if (q.type === "radio" && !responses[q.key]) {
        Alert.alert("Missing answer", `Please answer: ${q.question}`);
        return false;
      }
      if (q.type === "multiselect" && !responses[q.key]) {
        setResponses((prev) => ({ ...prev, [q.key]: [] }));
      }
    }
    return true;
  };

  const submitSurvey = async () => {
    if (!validate()) return;

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/generate-result`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          responses,
          device_id: Device.osInternalBuildId || "unknown-device",
        }),
      });

      if (!res.ok) {
        throw new Error(`Server error: ${res.status}`);
      }

      const data = await res.json();
      setResult(data);
      setStep("result");
    } catch (err: any) {
      console.error(err);
      Alert.alert("Error", err.message || "Could not generate result.");
    } finally {
      setLoading(false);
    }
  };

  const enableDailyQuotes = async () => {
    if (!result) return;

    try {
      const token = await registerForPushNotificationsAsync();
      if (!token) {
        Alert.alert("Notification unavailable", "Could not get push token.");
        return;
      }

      const res = await fetch(`${API_BASE_URL}/subscribe-push`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          expo_push_token: token,
          timezone: "Asia/Seoul",
          preferred_hour: 8,
          quote_theme: result.recommended_quote_theme || "general",
        }),
      });

      const data = await res.json();
      if (data.ok) {
        Alert.alert("Done", "Daily eye health quotes are enabled.");
      } else {
        Alert.alert("Error", data.message || "Subscription failed.");
      }
    } catch (err: any) {
      console.error(err);
      Alert.alert("Error", err.message || "Could not enable notifications.");
    }
  };

  if (step === "intro") {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>👁️ Eye Health Guide</Text>
        <Text style={styles.subtitle}>
          A short educational survey for eye health awareness.
        </Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>What this app does</Text>
          <Text style={styles.bodyText}>
            • Asks quick questions about lifestyle and eye health{"\n"}
            • Estimates an educational risk level{"\n"}
            • Generates a personalized guidance sheet{"\n"}
            • Sends optional daily eye health quotes
          </Text>
        </View>

        <View style={styles.warningCard}>
          <Text style={styles.warningText}>
            Educational use only. This app does not diagnose, treat, or replace
            medical advice. If you have eye symptoms or concerns, see an eye
            doctor.
          </Text>
        </View>

        <Button title="Start Survey" onPress={() => setStep("survey")} />
      </ScrollView>
    );
  }

  if (step === "survey") {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Survey</Text>

        {Object.entries(sections).map(([section, qs]) => (
          <View key={section} style={styles.section}>
            <Text style={styles.sectionTitle}>{section}</Text>

            {qs.map((q) => (
              <View key={q.key} style={styles.questionBlock}>
                <Text style={styles.question}>{q.question}</Text>

                {q.options.map((option) => {
                  const selected =
                    q.type === "radio"
                      ? responses[q.key] === option
                      : (responses[q.key] || []).includes(option);

                  return (
                    <TouchableOpacity
                      key={option}
                      style={[
                        styles.option,
                        selected ? styles.optionSelected : null,
                      ]}
                      onPress={() => {
                        if (q.type === "radio") selectRadio(q.key, option);
                        else toggleMulti(q.key, option);
                      }}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          selected ? styles.optionTextSelected : null,
                        ]}
                      >
                        {selected ? "✓ " : ""}
                        {option}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>
        ))}

        <Button
          title={loading ? "Generating..." : "Submit & Get My Sheet"}
          onPress={submitSurvey}
          disabled={loading}
        />

        <View style={styles.largeSpacer} />
      </ScrollView>
    );
  }

  if (step === "result" && result) {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Your Result</Text>

        <View style={styles.card}>
          <Text style={styles.metric}>
            {result.risk.emoji} {result.risk.level}
          </Text>
          <Text style={styles.subtitle}>Score: {result.risk.score}</Text>
        </View>

        {result.risk.triggered.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>What contributed to your score</Text>
            {result.risk.triggered.map((item) => (
              <Text key={item} style={styles.bodyText}>
                • {item}
              </Text>
            ))}
          </View>
        )}

        <View style={styles.quoteCard}>
          <Text style={styles.cardTitle}>Today’s Eye Health Quote</Text>
          <Text style={styles.quoteText}>“{result.daily_quote.text}”</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Personalized Sheet</Text>
          <Text style={styles.bodyText}>{result.advice}</Text>
        </View>

        <Button title="Enable Daily Quote Notifications" onPress={enableDailyQuotes} />

        <View style={styles.smallSpacer} />

        <Button
          title="Start Over"
          onPress={() => {
            setResponses({});
            setResult(null);
            setStep("intro");
          }}
        />

        <View style={styles.largeSpacer} />
      </ScrollView>
    );
  }

  return null;
}

async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (!Device.isDevice) {
    Alert.alert("Physical device required", "Push notifications need a real device.");
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    return null;
  }

  const tokenData = await Notifications.getExpoPushTokenAsync();
  const token = tokenData.data;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("daily-quotes", {
      name: "Daily Quotes",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  return token;
}

const styles = StyleSheet.create({
  container: {
    padding: 24,
    paddingTop: 64,
    backgroundColor: "#F7F8FA",
  },
  title: {
    fontSize: 32,
    fontWeight: "800",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: "#555",
    marginBottom: 24,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 12,
  },
  questionBlock: {
    marginBottom: 20,
  },
  question: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 8,
  },
  option: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    marginBottom: 8,
  },
  optionSelected: {
    backgroundColor: "#1E88E5",
    borderColor: "#1E88E5",
  },
  optionText: {
    fontSize: 15,
    color: "#222",
  },
  optionTextSelected: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#ECECEC",
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 8,
  },
  bodyText: {
    fontSize: 15,
    lineHeight: 22,
    color: "#333",
  },
  warningCard: {
    backgroundColor: "#FFF3CD",
    borderRadius: 16,
    padding: 18,
    marginBottom: 24,
  },
  warningText: {
    color: "#6B4E00",
    lineHeight: 22,
  },
  metric: {
    fontSize: 28,
    fontWeight: "800",
  },
  quoteCard: {
    backgroundColor: "#E8F3FF",
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
  },
  quoteText: {
    fontSize: 18,
    fontStyle: "italic",
    lineHeight: 26,
  },
  smallSpacer: {
    height: 12,
  },
  largeSpacer: {
    height: 40,
  },
});