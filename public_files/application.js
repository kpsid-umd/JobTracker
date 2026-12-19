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
 if(jobs.location){
  details = jobs.location;
 }
  if(jobs.work_mode){
    details = details + " - " + jobs.work_mode;
  }
  if(jobs.employment_type){
    details = details + " - " + jobs.employment_type;
  }
  return details;
 }
const slider = new Swiper("#job-slide", {
  slidesPerView: 2,
  spaceBetween: 14,
  navigation:{
    nextEl:".swiper-button-next",
    prevEl:".swiper-button-prev"
  }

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
      note.textContent =
        status === "applied" ? "Saved as Applied ✓" : "Saved ✓";
      buttonArea.appendChild(note);
      loadStatistics();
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

loadStatistics();