const express = require("express");
const supabaseClient = require("@supabase/supabase-js");
const dotenv = require("dotenv");
const cors = require("cors");

const FREEHIRE_API = "https://freehire.me/api/v1"

const app = express();
const port = 3000;
dotenv.config();

app.use(express.json());
app.use(express.static("public_files"));
app.use(require("cors")());

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = supabaseClient.createClient(supabaseUrl, supabaseKey);

app.get("/api/applications", async (req, res) => {
  console.log("Attempting to get all Applications");

  const { data, error } = await supabase.from("tracker_application").select().order("applied_date", {ascending: false, nullsFirst:false});

  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    res.statusCode = 500;
    res.json({
      message: "An error occurred when attempting to retrieve your data",
    });
  } else {
    console.log(`Recieved Data: ${JSON.stringify(data)}`);
    res.json(data);
  }
});

app.post("/api/applications", async (req, res) => {
  console.log("Attempting to add Application");
  console.log(`Request: ${JSON.stringify(req.body)}`);

  const jobSlug = req.body.job_slug;
  const jobTitle = req.body.job_title;
  const company = req.body.company;
  const status = req.body.status || "saved";
  const appliedDate = req.body.applied_date || null;
  const interviewDate = req.body.interview_date || null;
  const notes = req.body.notes || null;

  if (!jobSlug || !jobTitle || !company) {
    console.log(`Missing the required job fields`);
    res.statusCode = 400;
    res.json({
      message: `job_slug, job_title, and company are required!!`,
    });
    return;
  }

  const { data, error } = await supabase
    .from("tracker_application")

    .insert([
      {
        job_slug: jobSlug,
        job_title: jobTitle,
        company: company,
        status: status,
        applied_date: appliedDate,
        interview_date: interviewDate,
        notes: notes,
      },
    ])
    .select();

  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    res.statusCode = 500;
    res.json({
      message: "An error occurred when attempting to save your data",
    });
  } else {
    console.log(`Saved Data: ${JSON.stringify(data)}`);
    res.json(data);
  }
});

app.patch("/api/applications/:job_slug", async (req, res) => {
  const jobSlug = req.params.job_slug;
  console.log(`Attempting to update Application: ${jobSlug}`);
  
  const { data, error } = await supabase
    .from("tracker_application")
    .update({status: req.body.status })
    .eq("job_slug", jobSlug)
    .select();

  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    res.statusCode = 500;
    res.json({
      message: "An error occurred when attempting to update your data",
    });
  } else {
    console.log(`Updated Data: ${JSON.stringify(data)}`);
    res.json(data);
  }
});
app.delete("/api/applications/:job_slug", async (req, res) => {
  const jobSlug = req.params.job_slug;
  console.log(`Attempting to delete Application: ${jobSlug}`);

  const { error } = await supabase
    .from("tracker_application")
    .delete()
    .eq("job_slug", jobSlug);

  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    res.statusCode = 500;
    res.json({
      message: "An error occurred when attempting to delete your data",
    });
  } else {
    res.json({
      message: `Deleted ${jobSlug}`,
    });
  }
});


app.get("/api/stats", async (req, res) => {
  console.log("Attempting to get Application Stats");

  const { data, error } = await supabase
    .from("tracker_application")
    .select("status");

  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    res.statusCode = 500;
    res.json({
      message: "An error occurred when attempting to retrieve stats",
    });
  } else {
    res.json({
      total: data.length,
      saved: data.filter((item) => item.status === "saved").length,
      applied: data.filter((item) => item.status === "applied").length,
      interview: data.filter((item) => item.status === "interview").length,
      offer: data.filter((item) => item.status === "offer").length,
      rejected: data.filter((item) => item.status === "rejected").length,
    });
  }
});

app.get("/api/jobs/search", async (req, res) => {
  try{ 
    const params = new URLSearchParams(req.query).toString();
    const url  = `${FREEHIRE_API}/jobs/search${params ? `?${params}` : ""}`;

    const response = await fetch (url);
    const data = await response.json();
    res.status(response.status).json(data); 
  } catch (error){
    console.error("Freehire API Error While Searching", error);
    res.status(500).json({message: "Failed to fetch the jobs from Freehire API"});
  }
});

app.get ("/api/jobs/facets", async (req, res) => {
   try{ 
    const params = new URLSearchParams(req.query).toString();
    const url  = `${FREEHIRE_API}/jobs/facets${params ? `?${params}` : ""}`;

    const response = await fetch (url);
    const data = await response.json();
    res.status(response.status).json(data);
   } catch (error){
    console.error("Freehire API Facets Error", error);
    res.status(500).json({message: "Failed to fetch the job facets from Freehire API"});
   }
});

app.get ("/api/jobs/:slug", async (req, res) => {
try{ 
    const {slug} = req.params;
    const response = await fetch(`${FREEHIRE_API}/jobs/${encodeURIComponent(slug)}`);
    const data = await response.json(); 
    res.status(response.status).json(data);
  }catch (error){
    console.error("FREEHIRE API Job Information Error", error);
    res.status(500).json({message: "Couldn't retrive job details from Freehire API"});
  }
});

app.listen(port, () => {
  console.log(`App is available on port: ${port}`);
});

module.exports = app;

