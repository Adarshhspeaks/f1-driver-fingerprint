export default function ModelReport() {
  return (
    <section id="model-report" className="report-section reveal" aria-labelledby="report-title">
      <div className="section-head">
        <p className="kicker">Leave-One-Race-Out Evaluation</p>
        <h2 id="report-title">Model Report</h2>
      </div>

      <div className="report-grid">
        <div className="report-card">
          <h3>Performance Metrics</h3>
          <div className="report-metrics">
            <div>
              <span>Accuracy (unseen races)</span>
              <b>73.5%</b>
            </div>
            <div>
              <span>Balanced accuracy</span>
              <b>73.3%</b>
            </div>
            <div>
              <span>Majority baseline</span>
              <b>56.2%</b>
            </div>
            <div>
              <span>Dataset</span>
              <b>260 laps</b>
            </div>
          </div>
          <p className="report-note">
            Evaluated with Leave-One-Group-Out cross-validation across all 24 circuits of the 2024 qualifying season.
          </p>
        </div>

        <div className="report-card">
          <h3>Confusion Matrix</h3>
          <div className="table-scroll">
            <table className="cm-table" aria-label="Confusion matrix">
              <thead>
                <tr>
                  <th>Actual \ Predicted</th>
                  <th>VER</th>
                  <th>PER</th>
                  <th>Right / Wrong</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>VER (146)</th>
                  <td className="cm-hit">109</td>
                  <td className="cm-miss">37</td>
                  <td>109 right · 37 wrong</td>
                </tr>
                <tr>
                  <th>PER (114)</th>
                  <td className="cm-miss">32</td>
                  <td className="cm-hit">82</td>
                  <td>82 right · 32 wrong</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="report-note">
            Limitations: pace differences, car setup choices, track evolution, and traffic can affect telemetry features alongside driving style.
          </p>
        </div>
      </div>
    </section>
  )
}
