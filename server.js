require("dotenv").config();

const app = require("./src/app");
const { connectDB } = require("./src/config/db");

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    console.log("Connecting to MongoDB... ⏳");

    await connectDB(process.env.MONGODB_URI);

    console.log("MongoDB Connected ✅");

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Mini Photo Vault backend running on port ${PORT} 🚀`);
    });

  } catch (error) {
    console.error("❌ Failed to start server:", error.message);
    process.exit(1);
  }
}

startServer();