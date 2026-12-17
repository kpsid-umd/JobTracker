async function loadStatistics() {
  const res = await fetch("/api/stats");
  const stats = await res.json();

  document.getElementById("stat-table").innerHTML =
    `<div>Total: ${stats.total}</div> 
        <div>Saved: ${stats.saved}</div>
        <div>Applied: ${stats.applied}</div>
        <div>Interview: ${stats.interview}</div>
        <div>Offer: ${stats.offer}</div>
        <div>Rejected: ${stats.rejected}</div>`;

  new Chart(document.getElementById("stat-chart"), {
    type: "bar",
    data: {
      labels: ["Saved", "Applied", "Interview", "Offer", "Rejected"],
      datasets: [
        {
          label: "Applications",
          data: [
            stats.saved,
            stats.applied,
            stats.interview,
            stats.offer,
            stats.rejected,
          ],
          backgroundColor: "lightseagreen",
        },
      ],
    },
    options: {
      scales: {
        y: { beginAtZero: true, ticks: { stepSize: 1 } },
      },
    },
  });
}

loadStatistics();
