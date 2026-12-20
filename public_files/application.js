function showPage(pageName) {
  document.querySelectorAll(".main-container section").forEach((section) => {
    section.classList.remove("current-page");
  });
  document.getElementById(pageName + "-page").classList.add("current-page");

  document.querySelectorAll(".navbutton").forEach((button) => {
    button.classList.toggle("default", button.dataset.page === pageName);
  });
}

document.querySelectorAll(".navbutton").forEach((button) => {
  button.onclick = function () {
    showPage(button.dataset.page);
  };
});

document.getElementById("fast-job-search").onsubmit = function () {
  document.getElementById("search-keyword").value = document
    .getElementById("job-search-input")
    .value.trim();
  showPage("search");
  searchJobs(0);
  return false;
};

let statsChart = null;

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

  if (statsChart) {
    statsChart.destroy();
  }
  statsChart = new Chart(document.getElementById("stat-chart"), {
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
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: true, ticks: { stepSize: 1 } },
      },
    },
  });
}

const SEARCH_LIMIT = 10;
let searchOffset = 0;
let searchTotal = 0;

function companyName(job) {
  return job["company"] || "Company not listed";
}

function detailedJobs(jobs) {
  let details = "";
  if (jobs.location) {
    details = jobs.location;
  }
  if (jobs.work_mode) {
    details = details + " - " + jobs.work_mode;
  }
  if (jobs.employment_type) {
    details = details + " - " + jobs.employment_type;
  }
  return details;
}
const slider = new Swiper("#job-slide", {
  slidesPerView: 2,
  spaceBetween: 14,
  observer: true,
  observeParents: true,
  navigation: {
    nextEl: ".swiper-button-next",
    prevEl: ".swiper-button-prev",
  },
  pagination: {
    el: ".swiper-pagination",
    clickable: true,
  },
});
async function searchJobs(offset) {
  searchOffset = offset;
  const message = document.getElementById("search-message");
  const progressTracker = document.querySelector("#job-slide .swiper-wrapper");

  message.innerHTML = "Searching...";
  progressTracker.innerHTML = "";

  const params = new URLSearchParams();
  const keyword = document.getElementById("search-keyword").value.trim();
  const employmentType = document.getElementById("search-employment").value;
  const workMode = document.getElementById("search-workmode").value;
  const country = document
    .getElementById("search-country")
    .value.trim()
    .toLowerCase();

  if (keyword) params.set("q", keyword);
  if (employmentType) params.set("employment_type", employmentType);
  if (workMode) params.set("work_mode", workMode);
  if (country) params.set("countries", country);
  params.set("limit", SEARCH_LIMIT);
  params.set("offset", offset);

  try {
    const res = await fetch(`/api/jobs/search?${params.toString()}`);
    const json = await res.json();
    console.log(json);

    if (!res.ok) {
      message.innerHTML = json["message"] || "The job search failed";
      updateSearchPages(0);
      return;
    }

    const jobs = json["data"] || [];
    searchTotal = json["meta"] ? json["meta"]["total"] : jobs.length;

    if (jobs.length === 0) {
      message.innerHTML = "No jobs found. Try different filters.";
      updateSearchPages(0);
      return;
    }

    message.innerHTML = `${searchTotal.toLocaleString()} jobs found`;
    jobs.forEach((job) => progressTracker.appendChild(makeJobCard(job)));
    updateSearchPages(jobs.length);
    slider.update();
    slider.slideTo(0);
  } catch (error) {
    console.log(error);
    message.innerHTML = "Something went wrong while searching";
    updateSearchPages(0);
  }
}

function makeJobCard(job) {
  const card = document.createElement("div");
  card.setAttribute("class", "job-card swiper-slide");

  const title = document.createElement("h3");
  const postingLink = job["url"] || job["apply_url"];
  if (postingLink) {
    const link = document.createElement("a");
    link.setAttribute("href", postingLink);
    link.setAttribute("target", "_blank");
    link.textContent = job["title"];
    title.appendChild(link);
  } else {
    title.textContent = job["title"];
  }

  const company = document.createElement("p");
  company.setAttribute("class", "job-company");
  company.textContent = companyName(job);

  const details = document.createElement("p");
  details.setAttribute("class", "job-meta");
  details.textContent = detailedJobs(job);

  const buttons = document.createElement("div");
  buttons.setAttribute("class", "job-buttons");

  const saveButton = document.createElement("button");
  saveButton.textContent = "Save";
  saveButton.onclick = function () {
    saveJob(job, "saved", buttons);
  };

  const appliedButton = document.createElement("button");
  appliedButton.textContent = "I Applied";
  appliedButton.onclick = function () {
    saveJob(job, "applied", buttons);
  };

  buttons.appendChild(saveButton);
  buttons.appendChild(appliedButton);

  card.appendChild(title);
  card.appendChild(company);
  card.appendChild(details);
  card.appendChild(buttons);
  return card;
}

async function saveJob(job, status, buttonArea) {
  const body = {
    job_slug: job["public_slug"],
    job_title: job["title"],
    company: companyName(job),
    status: status,
  };
  if (status === "applied") {
    body["applied_date"] = new Date().toISOString().slice(0, 10);
  }

  const note = document.createElement("span");
  try {
    const res = await fetch("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (res.ok) {
      buttonArea.innerHTML = "";
      note.textContent = status === "applied" ? "Saved as Applied " : "Saved ";
      buttonArea.appendChild(note);
      loadStatistics();
      loadApplications();
    } else {
      note.textContent = "Could not save (it may already be saved)";
      buttonArea.appendChild(note);
    }
  } catch (error) {
    console.log(error);
    note.textContent = "Could not save";
    buttonArea.appendChild(note);
  }
}

function updateSearchPages(shownCount) {
  const prev = document.getElementById("search-prev");
  const next = document.getElementById("search-next");
  const info = document.getElementById("search-page-info");

  prev.disabled = searchOffset === 0;
  next.disabled = searchOffset + SEARCH_LIMIT >= Math.min(searchTotal, 10000);

  if (shownCount === 0) {
    info.innerHTML = "";
  } else {
    info.innerHTML = `${searchOffset + 1} - ${searchOffset + shownCount} of ${searchTotal.toLocaleString()}`;
  }
}

document.getElementById("search-form").onsubmit = function () {
  searchJobs(0);
  return false;
};
document.getElementById("search-prev").onclick = function () {
  searchJobs(Math.max(0, searchOffset - SEARCH_LIMIT));
};
document.getElementById("search-next").onclick = function () {
  searchJobs(searchOffset + SEARCH_LIMIT);
};
updateSearchPages(0);

async function loadApplications() {
  const upcoming = document.getElementById("upcoming-interviews");
  const recent = document.getElementById("home-application-list");
  const applist = document.getElementById("applications-list");

  try {
    const res = await fetch("/api/applications");
    const json = await res.json();
    const apps = Array.isArray(json) ? json : json.data || [];

    const interviews = apps.filter((app) => app.status == "interview");
    if (interviews.length == 0) {
      upcoming.innerHTML =
        "<p> No upcoming interviews yet. Apply to more positions to get invited for an interview.</p>";
    } else {
      upcoming.innerHTML = "";
      interviews.forEach((app) => {
        const div = document.createElement("div");
        div.className = "job-card";
        div.innerHTML = `<strong>${app.job_title}</strong> - ${app.company}`;
        upcoming.appendChild(div);
      });
    }

    const recentApps = apps.slice(0, 5);
    if (recentApps.length === 0) {
      recent.innerHTML = "<p> No applications saved yet.</p>";
    } else {
      recent.innerHTML = "";
      recentApps.forEach((app) => {
        const div = document.createElement("div");
        div.className = "job-card";
        div.innerHTML = `<strong>${app.job_title}</strong> (${app.status}) <br>${app.company}`;
        recent.appendChild(div);
      });
    }
    if (apps.length == 0) {
      applist.innerHTML =
        "<p> No applications yet, apply for more jobs from the Search Page to update!</p>";
    } else {
      applist.innerHTML = "";
      apps.forEach((app) => {
        const card = document.createElement("div");
        card.className = "job-card";
        const dateinfo = app.applied_date
          ? `| Applied: ${app.applied_date}`
          : "";
        card.innerHTML = `<h3>${app.job_title}</h3><p class="job-company">${app.company}</p><p class="job-meta">Status: ${app.status}${dateinfo}</p>`;

        const select = document.createElement("select");
        ["saved", "applied", "interview", "offer", "rejected"].forEach((s) => {
          const opt = document.createElement("option");
          opt.value = s;
          opt.textContent = s;
          if (app.status === s) opt.selected = true;
          select.appendChild(opt);
        });
        const update_button = document.createElement("button");
        update_button.textContent = "Update";
        update_button.onclick = async function () {
          const res = await fetch(
            `/api/applications/${encodeURIComponent(app.job_slug)}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ status: select.value }),
            },
          );
          if (res.ok) {
            loadStatistics();
            loadApplications();
          } else {
            const errText = await res.text();
            console.error("Update failed:", res.status, errText);
            alert(`Update failed (${res.status})`);
          }
        };
        card.appendChild(select);
        card.appendChild(update_button);
        applist.appendChild(card);
      });
    }
  } catch (error) {
    console.log(error);
    upcoming.innerHTML = "Could not load Interviews";
    recent.innerHTML = "Could not load Applications";
    applist.innerHTML = "Could not load Applications";
  }
}

loadStatistics();
loadApplications();
