import HelperInterface
import SMCKit

/// Keeps Curve mode's fan speeds steady and ramps them rather than jumping.
struct CurveSpeedHold {
    /// Degrees the temperature must fall below the one that set the speed before the fans slow down or stop.
    static let hysteresis = 4.0
    /// How long a higher speed must stay wanted before the fans speed up, so short spikes pass.
    static let riseDelay = Duration.seconds(4)
    /// Fastest change in RPM per second: quick enough up to keep up with load, slow enough down to go unnoticed.
    static let rampUp = 400.0
    static let rampDown = 100.0

    private var rpms: [Double]?
    private var date: ContinuousClock.Instant?
    private var higherSince: ContinuousClock.Instant?

    mutating func reset() {
        rpms = nil
        date = nil
        higherSince = nil
    }

    /// - Parameters:
    ///   - rising: The curve's speeds at the temperature.
    ///   - falling: The curve's speeds `hysteresis` degrees higher.
    mutating func speeds(
        rising: [Double], falling: [Double], fans: [Fan], now: ContinuousClock.Instant
    ) -> [Double] {
        defer { date = now }
        guard let held = rpms, let date, held.count == rising.count, falling.count == rising.count,
              fans.count == rising.count else {
            higherSince = nil
            rpms = rising
            return rising
        }

        let rpm = { (value: Double) in value == FanSpeedRequest.off ? 0 : value }
        if !zip(rising, held).contains(where: { rpm($0) > rpm($1) }) {
            higherSince = nil
        } else if higherSince == nil {
            higherSince = now
        }
        let mayRise = higherSince.map { now - $0 >= Self.riseDelay } ?? false
        let seconds = (now - date) / .seconds(1)

        let next = fans.indices.map { index in
            let (fan, current, up, down) = (fans[index], rpm(held[index]), rpm(rising[index]), rpm(falling[index]))
            // Full speed, whether the curve or a missing reading asks for it, applies at once.
            if up >= fan.maximumRPM { return fan.maximumRPM }
            let goal = up > current ? (mayRise ? up : current) : min(down, current)
            let stepped = goal > current
                ? min(goal, current + Self.rampUp * seconds)
                : max(goal, current - Self.rampDown * seconds)
            // A fan can't turn slower than its minimum: it starts there and stops from there.
            guard stepped < fan.minimumRPM else { return stepped }
            return goal > current ? fan.minimumRPM : FanSpeedRequest.off
        }
        rpms = next
        return next
    }
}
