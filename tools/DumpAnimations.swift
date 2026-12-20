// Gibt alle eingebauten Übungen (Vorlagen, Tipps, Animations-Keyframes) als JSON aus.
// Nur ein Hilfsprogramm für die WebApp – ändert nichts an der iOS-App.
import Foundation
import SwiftUI

func pt(_ p: CGPoint) -> [Double] { [Double(p.x), Double(p.y)] }
func jointName(_ j: Joint) -> String { "\(j)" }
func pose(_ p: FigurePose) -> [String: [Double]] {
    var d: [String: [Double]] = [:]
    for (j, v) in p.points { d[jointName(j)] = pt(v) }
    return d
}
func marker(_ m: FigureMarker) -> [String: Any] {
    ["from": jointName(m.from), "to": jointName(m.to), "t": m.t, "r": m.radius]
}
func prop(_ p: FigureProp) -> [String: Any] {
    switch p {
    case .floor(let y): return ["k": "floor", "y": y]
    case .box(let r): return ["k": "box", "x": r.origin.x, "y": r.origin.y, "w": r.width, "h": r.height]
    case .line(let a, let b, let w): return ["k": "line", "a": pt(a), "b": pt(b), "w": w]
    case .circle(let c, let r): return ["k": "circle", "c": pt(c), "r": r]
    }
}
func gear(_ g: FigureGear) -> [String: Any] {
    switch g {
    case .plate(let m): return ["k": "plate", "m": marker(m)]
    case .dumbbell(let m): return ["k": "dumbbell", "m": marker(m)]
    case .kettlebell(let m): return ["k": "kettlebell", "m": marker(m)]
    case .cuff(let m): return ["k": "cuff", "m": marker(m)]
    case .band(let a, let b): return ["k": "band", "a": marker(a), "b": marker(b)]
    case .cable(let p, let m): return ["k": "cable", "p": pt(p), "m": marker(m)]
    case .pad(let m): return ["k": "pad", "m": marker(m)]
    case .board(let m): return ["k": "board", "m": marker(m)]
    case .bar(let y, let x1, let x2): return ["k": "bar", "y": y, "x1": x1, "x2": x2]
    case .handle(let a, let b): return ["k": "handle", "a": marker(a), "b": marker(b)]
    }
}

var out: [[String: Any]] = []
for t in ExerciseLibrary.templates {
    var e: [String: Any] = [
        "key": t.key, "name": t.name, "group": t.group, "category": t.category, "symbol": t.symbol,
        "isTimed": t.isTimed, "usesMinutes": t.usesMinutes, "usesWeight": t.usesWeight,
        "sets": t.sets, "reps": t.reps, "duration": t.duration,
    ]
    if let g = ExerciseLibrary.guide(for: t.key) {
        let a = g.animation
        var guide: [String: Any] = ["setup": g.setup, "steps": g.steps, "focus": g.focus, "mistakes": g.mistakes]
        if let h = g.hint { guide["hint"] = h }
        var anim: [String: Any] = [
            "duration": a.duration, "thumb": a.thumbnailTime, "zoom": a.zoom,
            "frames": a.keyframes.map { [$0.time, pose($0.pose)] as [Any] },
            "props": a.props.map(prop), "gear": a.gear.map(gear),
        ]
        if let h = a.highlight { anim["highlight"] = marker(h) }
        guide["anim"] = anim
        e["guide"] = guide
    }
    out.append(e)
}
let plans = ExerciseLibrary.defaultPlans.map { ["name": $0.name, "keys": $0.keys, "sets": $0.sets as Any? ?? NSNull()] as [String: Any] }
let firstKeys = ExerciseLibrary.firstVersionKeys
let root: [String: Any] = ["exercises": out, "plans": plans, "firstVersionKeys": firstKeys]
let data = try! JSONSerialization.data(withJSONObject: root, options: [.sortedKeys])
let url = URL(fileURLWithPath: CommandLine.arguments[1])
try! data.write(to: url)
print("OK \(out.count) Übungen → \(url.path)")
