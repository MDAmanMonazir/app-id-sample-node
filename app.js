/*
 Copyright 2019 IBM Corp.
 Licensed under the Apache License, Version 2.0 (the "License");
 you may not use this file except in compliance with the License.
 You may obtain a copy of the License at
 http://www.apache.org/licenses/LICENSE-2.0
 Unless required by applicable law or agreed to in writing, software
 distributed under the License is distributed on an "AS IS" BASIS,
 WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 See the License for the specific language governing permissions and
 limitations under the License.
 */

const express = require("express");
const session = require("express-session");
const passport = require("passport");
const appID = require("ibmcloud-appid");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { v4: uuidv4 } = require("uuid");

const WebAppStrategy = appID.WebAppStrategy;
const ReportAnalyzer = require("./reportAnalyzer");

const app = express();
const reportAnalyzer = new ReportAnalyzer();

const CALLBACK_URL = "/ibm/cloud/appid/callback";

const port = process.env.PORT || 3000;

// Setup express application to use express-session middleware
// Must be configured with proper session storage for production
// environments. See https://github.com/expressjs/session for
// additional documentation
app.use(session({
	secret: "123456",
	resave: true,
	saveUninitialized: true,
	proxy: true
}));

// Configure express application to use passportjs
app.use(passport.initialize());
app.use(passport.session());

let webAppStrategy = new WebAppStrategy(getAppIDConfig());
passport.use(webAppStrategy);

// Configure passportjs with user serialization/deserialization. This is required
// for authenticated session persistence accross HTTP requests. See passportjs docs
// for additional information http://passportjs.org/docs
passport.serializeUser((user, cb) => cb(null, user));
passport.deserializeUser((obj, cb) => cb(null, obj));

// Configure multer for file uploads
const upload = multer({
	dest: "uploads/",
	limits: {
		fileSize: 10 * 1024 * 1024 // 10MB limit
	},
	fileFilter: (req, file, cb) => {
		const allowedTypes = /\.(pdf|png|jpg|jpeg|txt)$/i;
		if (allowedTypes.test(file.originalname)) {
			cb(null, true);
		} else {
			cb(new Error("Invalid file type. Only PDF, PNG, JPG, JPEG, and TXT files are allowed."));
		}
	}
});

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
	fs.mkdirSync(uploadsDir, { recursive: true });
}

// Callback to finish the authorization process. Will retrieve access and identity tokens/
// from AppID service and redirect to either (in below order)
// 1. the original URL of the request that triggered authentication, as persisted in HTTP session under WebAppStrategy.ORIGINAL_URL key.
// 2. successRedirect as specified in passport.authenticate(name, {successRedirect: "...."}) invocation
// 3. application root ("/")
app.get(CALLBACK_URL, passport.authenticate(WebAppStrategy.STRATEGY_NAME, { failureRedirect: '/error', session: false }));

// Protect everything under /protected
app.use("/protected", passport.authenticate(WebAppStrategy.STRATEGY_NAME, { session: false }));

// This will statically serve pages:
app.use(express.static("public"));

// // This will statically serve the protected page (after authentication, since /protected is a protected area):
app.use('/protected', express.static("protected"));

app.get("/logout", (req, res) => {
	//Note: if you enabled SSO for Cloud Directory be sure to use webAppStrategy.logoutSSO instead.
	req._sessionManager = false;
	WebAppStrategy.logout(req);
	res.clearCookie("refreshToken");
	res.redirect("/");
});

//Serves the identity token payload
app.get("/protected/api/idPayload", (req, res) => {
	res.send(req.session[WebAppStrategy.AUTH_CONTEXT].identityTokenPayload);
});

// Helper function to get user ID from session
function getUserId(req) {
	try {
		const authContext = req.session[WebAppStrategy.AUTH_CONTEXT];
		if (authContext && authContext.identityTokenPayload) {
			return authContext.identityTokenPayload.sub || 
			       authContext.identityTokenPayload.email || 
			       authContext.identityTokenPayload.name || 
			       "anonymous";
		}
	} catch (e) {
		console.error("Error getting user ID:", e);
	}
	return "anonymous";
}

// Helper function to extract text from file
async function extractTextFromFile(filePath, mimetype) {
	const fileExtension = path.extname(filePath).toLowerCase();
	
	try {
		if (fileExtension === ".txt") {
			return fs.readFileSync(filePath, "utf8");
		} else if (fileExtension === ".pdf") {
			// For PDF, we'll use a simple text extraction
			// In production, you'd use a library like pdf-parse
			try {
				const pdfParse = require("pdf-parse");
				const dataBuffer = fs.readFileSync(filePath);
				const data = await pdfParse(dataBuffer);
				return data.text;
			} catch (e) {
				// Fallback: return a message
				return "PDF file uploaded. Text extraction requires pdf-parse library. Please install it with: npm install pdf-parse";
			}
		} else if ([".jpg", ".jpeg", ".png"].includes(fileExtension)) {
			// For images, we'd need OCR (like Tesseract.js)
			// For now, return a placeholder
			return "Image file uploaded. OCR (Optical Character Recognition) is required to extract text from images. This feature can be enabled with Tesseract.js library.";
		}
		return "Unable to extract text from this file type.";
	} catch (error) {
		console.error("Error extracting text:", error);
		throw new Error("Failed to extract text from file");
	}
}

// API endpoint to analyze a report
app.post("/protected/api/analyze", upload.single("report"), async (req, res) => {
	try {
		if (!req.file) {
			return res.status(400).json({ success: false, error: "No file uploaded" });
		}

		const userId = getUserId(req);
		const filePath = req.file.path;
		const filename = req.file.originalname;

		// Extract text from file
		let text;
		try {
			text = await extractTextFromFile(filePath, req.file.mimetype);
		} catch (error) {
			// Clean up uploaded file
			fs.unlinkSync(filePath);
			return res.status(500).json({ success: false, error: error.message });
		}

		// Analyze the report
		const analysis = reportAnalyzer.analyzeReport(text, filename);

		// Generate report ID
		const reportId = uuidv4();

		// Save the report
		const savedReport = reportAnalyzer.saveReport(userId, analysis, reportId);

		// Clean up uploaded file
		fs.unlinkSync(filePath);

		res.json({
			success: true,
			reportId: reportId,
			analysis: analysis
		});
	} catch (error) {
		console.error("Error analyzing report:", error);
		if (req.file && fs.existsSync(req.file.path)) {
			fs.unlinkSync(req.file.path);
		}
		res.status(500).json({ success: false, error: "Failed to analyze report" });
	}
});

// API endpoint to get report history
app.get("/protected/api/history", (req, res) => {
	try {
		const userId = getUserId(req);
		const reports = reportAnalyzer.getUserReports(userId);
		res.json(reports);
	} catch (error) {
		console.error("Error getting report history:", error);
		res.status(500).json({ success: false, error: "Failed to retrieve report history" });
	}
});

// API endpoint to get a specific report
app.get("/protected/api/report/:reportId", (req, res) => {
	try {
		const userId = getUserId(req);
		const reportId = req.params.reportId;
		const report = reportAnalyzer.loadReport(reportId);

		if (!report) {
			return res.status(404).json({ success: false, error: "Report not found" });
		}

		// Verify the report belongs to the user
		if (report.userId !== userId) {
			return res.status(403).json({ success: false, error: "Access denied" });
		}

		res.json({ success: true, analysis: report.analysis });
	} catch (error) {
		console.error("Error getting report:", error);
		res.status(500).json({ success: false, error: "Failed to retrieve report" });
	}
});

// API endpoint to download a report
app.get("/protected/api/download/:reportId", (req, res) => {
	try {
		const userId = getUserId(req);
		const reportId = req.params.reportId;
		const report = reportAnalyzer.loadReport(reportId);

		if (!report) {
			return res.status(404).send("Report not found");
		}

		// Verify the report belongs to the user
		if (report.userId !== userId) {
			return res.status(403).send("Access denied");
		}

		// Generate downloadable report
		const reportText = reportAnalyzer.generateDownloadableReport(report);

		// Set headers for download
		res.setHeader("Content-Type", "text/plain");
		res.setHeader("Content-Disposition", `attachment; filename="report_${reportId}.txt"`);
		res.send(reportText);
	} catch (error) {
		console.error("Error downloading report:", error);
		res.status(500).send("Failed to download report");
	}
});

app.get('/error', (req, res) => {
	res.send('Authentication Error');
});

app.listen(port, () => {
	console.log("Listening on http://localhost:" + port);
});

function getAppIDConfig() {
	let config;

	try {
		// if running locally we'll have the local config file
		config = require('./localdev-config.json');
	} catch (e) {
		if (process.env.APPID_SERVICE_BINDING) { // if running on Kubernetes this env variable would be defined
			config = JSON.parse(process.env.APPID_SERVICE_BINDING);
			config.redirectUri = process.env.redirectUri;
		} else { // running on CF
			let vcapApplication = JSON.parse(process.env["VCAP_APPLICATION"]);
			return { "redirectUri": "https://" + vcapApplication["application_uris"][0] + CALLBACK_URL };
		}
	}
	return config;
}
