import WidgetKit
import SwiftUI

// Estrutura de dados compartilhada via App Group com o app React Native
struct ZestWidgetEntry: TimelineEntry {
    let date: Date
    let todayFormatted: String
    let remainingFormatted: String
    let dayNumber: Int
    let weekdayName: String
    let monthName: String
    let progressPercent: Int
}

// Provedor de linha do tempo do Widget (WidgetKit TimelineProvider)
struct ZestWidgetProvider: TimelineProvider {
    func placeholder(in context: Context) -> ZestWidgetEntry {
        ZestWidgetEntry(
            date: Date(),
            todayFormatted: "R$ 45,00",
            remainingFormatted: "R$ 155,00",
            dayNumber: 15,
            weekdayName: "Dom",
            monthName: "Nov",
            progressPercent: 22
        )
    }

    func getSnapshot(in context: Context, completion: @escaping (ZestWidgetEntry) -> Void) {
        completion(fetchSharedData())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<ZestWidgetEntry>) -> Void) {
        let entry = fetchSharedData()
        // Atualiza periodicamente a cada 15 minutos
        let nextUpdate = Calendar.current.date(byAdding: .minute, value: 15, to: Date()) ?? Date().addingTimeInterval(900)
        let timeline = Timeline(entries: [entry], policy: .after(nextUpdate))
        completion(timeline)
    }

    private func fetchSharedData() -> ZestWidgetEntry {
        let appGroupId = "group.com.estacio.zest"
        let userDefaults = UserDefaults(suiteName: appGroupId)
        let rawJson = userDefaults?.string(forKey: "widgetData")

        let now = Date()
        let calendar = Calendar.current
        let day = calendar.component(.day, from: now)
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "pt_BR")
        formatter.dateFormat = "EEE"
        let weekday = formatter.string(from: now).capitalized
        formatter.dateFormat = "MMM"
        let month = formatter.string(from: now).capitalized

        guard let data = rawJson?.data(using: .utf8),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return ZestWidgetEntry(
                date: now,
                todayFormatted: "R$ 0,00",
                remainingFormatted: "Defina meta",
                dayNumber: day,
                weekdayName: weekday,
                monthName: month,
                progressPercent: 0
            )
        }

        let todayFormatted = json["todayFormatted"] as? String ?? "R$ 0,00"
        let remainingFormatted = json["remainingFormatted"] as? String ?? "R$ 0,00"
        let todayTotal = json["todayTotal"] as? Double ?? 0.0
        let dailyGoal = json["dailyGoal"] as? Double ?? 0.0
        let progress = dailyGoal > 0 ? min(100, Int((todayTotal / dailyGoal) * 100)) : 0

        return ZestWidgetEntry(
            date: now,
            todayFormatted: todayFormatted,
            remainingFormatted: remainingFormatted,
            dayNumber: json["dayNumber"] as? Int ?? day,
            weekdayName: json["weekdayName"] as? String ?? weekday,
            monthName: json["monthName"] as? String ?? month,
            progressPercent: progress
        )
    }
}

// Visual do Widget Small no estilo Bento Dark Mode do Zest
struct ZestWidgetSmallView: View {
    var entry: ZestWidgetProvider.Entry

    var body: some View {
        ZStack {
            // Fundo escuro Bento com borda sutil
            Color(hex: "#161618")

            VStack(alignment: .leading, spacing: 6) {
                // Topo: Marca Zest + Badge de Data
                HStack {
                    HStack(spacing: 4) {
                        Circle()
                            .fill(Color(hex: "#1A66CC"))
                            .frame(width: 7, height: 7)
                        Text("ZEST")
                            .font(.system(size: 11, weight: .bold))
                            .foregroundColor(.white)
                            .tracking(0.8)
                    }

                    Spacer()

                    Text("\(entry.dayNumber) \(entry.monthName)")
                        .font(.system(size: 10, weight: .semibold))
                        .foregroundColor(Color(hex: "#8E8E93"))
                        .padding(.horizontal, 6)
                        .padding(.vertical, 2)
                        .background(Color(hex: "#26262A"))
                        .clipShape(Capsule())
                }

                Spacer()

                // Centro: Gastos de Hoje em Destaque
                VStack(alignment: .leading, spacing: 2) {
                    Text("Gastos de hoje")
                        .font(.system(size: 10, weight: .medium))
                        .foregroundColor(Color(hex: "#8E8E93"))
                    
                    Text(entry.todayFormatted)
                        .font(.system(size: 22, weight: .bold))
                        .foregroundColor(.white)
                        .minimumScaleFactor(0.8)
                        .lineLimit(1)
                }

                // Barra de progresso da meta
                GeometryReader { geo in
                    ZStack(alignment: .leading) {
                        Capsule()
                            .fill(Color(hex: "#26262A"))
                            .frame(height: 4)
                        
                        Capsule()
                            .fill(Color(hex: "#1A66CC"))
                            .frame(width: max(4, geo.size.width * CGFloat(min(100, entry.progressPercent)) / 100), height: 4)
                    }
                }
                .frame(height: 4)

                Spacer()

                // Botão de Ação Rápida em Azul #1A66CC
                HStack {
                    Image(systemName: "plus")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundColor(.white)
                    Text("Registrar")
                        .font(.system(size: 12, weight: .bold))
                        .foregroundColor(.white)
                    Spacer()
                    Image(systemName: "chevron.right")
                        .font(.system(size: 9, weight: .semibold))
                        .foregroundColor(Color.white.opacity(0.7))
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 7)
                .background(Color(hex: "#1A66CC"))
                .clipShape(RoundedRectangle(cornerRadius: 12))
            }
            .padding(12)
        }
        // Deep Link que abre a Ilha Dinâmica com teclado no app
        .widgetURL(URL(string: "zest://quick-expense"))
    }
}

// Definição principal do Widget Small
struct ZestWidgetSmall: Widget {
    let kind: String = "ZestWidgetSmall"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: ZestWidgetProvider()) { entry in
            ZestWidgetSmallView(entry: entry)
        }
        .configurationDisplayName("Zest Gastos")
        .description("Acompanhe seus gastos diários e registre rapidamente.")
        .supportedFamilies([.systemSmall])
    }
}

// Extensão utilitária para cores Hexadecimais no SwiftUI
extension Color {
    init(hex: String) {
        let hex = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var int: UInt64 = 0
        Scanner(string: hex).scanHexInt64(&int)
        let a, r, g, b: UInt64
        switch hex.count {
        case 3: // RGB (12-bit)
            (a, r, g, b) = (255, (int >> 8) * 17, (int >> 4 & 0xF) * 17, (int & 0xF) * 17)
        case 6: // RGB (24-bit)
            (a, r, g, b) = (255, int >> 16, int >> 8 & 0xFF, int & 0xFF)
        case 8: // ARGB (32-bit)
            (a, r, g, b) = (int >> 24, int >> 16 & 0xFF, int >> 8 & 0xFF, int & 0xFF)
        default:
            (a, r, g, b) = (255, 0, 0, 0)
        }
        self.init(
            .sRGB,
            red: Double(r) / 255,
            green: Double(g) / 255,
            blue: Double(b) / 255,
            opacity: Double(a) / 255
        )
    }
}
