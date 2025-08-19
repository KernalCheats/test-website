import type { Express } from "express";
import { createServer, type Server } from "http";
import session from "express-session";
import { storage } from "./storage";
import { sellAuth } from "./sellauth";
import { setupAuthRoutes, isAdminAuthenticated } from "./auth";
import crypto from "crypto";

export async function registerRoutes(app: Express): Promise<Server> {
  // Configure session middleware
  app.use(session({
    secret: process.env.SESSION_SECRET || 'your-secret-key-change-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: false, // Set to true in production with HTTPS
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
  }));
  
  // Setup authentication routes
  await setupAuthRoutes(app);
  // Product routes
  app.get("/api/products", async (req, res) => {
    try {
      const products = await storage.getAllProducts();
      res.json(products);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch products" });
    }
  });

  app.get("/api/products/featured", async (req, res) => {
    try {
      const products = await storage.getFeaturedProducts();
      res.json(products);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch featured products" });
    }
  });

  app.get("/api/products/:id", async (req, res) => {
    try {
      const product = await storage.getProduct(req.params.id);
      if (!product) {
        return res.status(404).json({ message: "Product not found" });
      }
      res.json(product);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch product" });
    }
  });

  // Discord routes
  app.get("/api/discord", async (req, res) => {
    try {
      const discordData = await storage.getDiscordData();
      if (!discordData) {
        return res.status(404).json({ message: "Discord data not found" });
      }
      res.json(discordData);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch Discord data" });
    }
  });

  // FAQ routes
  app.get("/api/faq", async (req, res) => {
    try {
      const faqItems = await storage.getAllFaqItems();
      res.json(faqItems);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch FAQ items" });
    }
  });

  // Payment routes
  app.post("/api/payment/checkout", async (req, res) => {
    try {
      const { productId, plan, email } = req.body;
      
      if (!productId || !plan || !email) {
        return res.status(400).json({ message: "Product ID, plan, and email are required" });
      }

      const product = await storage.getProduct(productId);
      if (!product) {
        return res.status(404).json({ message: "Product not found" });
      }

      // Get user's IP address
      const userIp = req.headers['x-forwarded-for'] as string || req.connection.remoteAddress || '127.0.0.1';
      
      const checkout = await sellAuth.createProductCheckout(product, plan, email, userIp);
      res.json(checkout);
    } catch (error) {
      console.error("Checkout creation failed:", error);
      res.status(500).json({ message: "Failed to create checkout" });
    }
  });

  // SellAuth webhook endpoint
  app.post("/api/webhook/sellauth", async (req, res) => {
    try {
      const signature = req.headers['x-sellauth-signature'];
      const payload = JSON.stringify(req.body);
      
      // Verify webhook signature (optional but recommended)
      // const expectedSignature = crypto.createHmac('sha256', process.env.SELLAUTH_WEBHOOK_SECRET || '')
      //   .update(payload)
      //   .digest('hex');
      
      const { event, data } = req.body;
      
      if (event === 'payment.completed') {
        // Handle successful payment
        console.log('Payment completed:', data);
        
        // Here you would:
        // 1. Verify the payment with SellAuth API
        // 2. Grant access to the product
        // 3. Send download links via email
        // 4. Update user account
        
        const paymentVerification = await sellAuth.verifyPayment(data.payment_id);
        
        if (paymentVerification.status === 'completed') {
          // Process the successful payment
          console.log('Payment verified:', paymentVerification);
        }
      }
      
      res.status(200).json({ received: true });
    } catch (error) {
      console.error("Webhook processing failed:", error);
      res.status(500).json({ message: "Webhook processing failed" });
    }
  });

  // Payment verification endpoint
  app.get("/api/payment/verify/:paymentId", async (req, res) => {
    try {
      const { paymentId } = req.params;
      const payment = await sellAuth.verifyPayment(paymentId);
      res.json(payment);
    } catch (error) {
      console.error("Payment verification failed:", error);
      res.status(500).json({ message: "Failed to verify payment" });
    }
  });

  // Support chat endpoint
  app.post("/api/support/message", async (req, res) => {
    try {
      const { name, email, message } = req.body;
      
      if (!name || !email || !message) {
        return res.status(400).json({ message: "Name, email, and message are required" });
      }

      // In a real application, you would integrate with an email service like:
      // - SendGrid
      // - Mailgun  
      // - AWS SES
      // - Nodemailer with SMTP
      
      // For now, we'll log the message and return success
      console.log('Support message received:', {
        name,
        email,
        message,
        timestamp: new Date().toISOString()
      });
      
      // Mock email sending to support@kernal.wtf
      const emailContent = `
New support message from Kernal.wtf:

From: ${name} (${email})
Message: ${message}
Timestamp: ${new Date().toISOString()}
      `;
      
      console.log('Email content that would be sent to support@kernal.wtf:', emailContent);
      
      res.json({ 
        success: true, 
        message: "Support message sent successfully" 
      });
    } catch (error) {
      console.error("Failed to send support message:", error);
      res.status(500).json({ message: "Failed to send support message" });
    }
  });

  // Admin endpoints (protected)
  app.post("/api/admin/products", isAdminAuthenticated, async (req, res) => {
    try {
      const productData = req.body;
      
      // Validate the product data
      if (!productData.name || !productData.description || !productData.price) {
        return res.status(400).json({ message: "Name, description, and price are required" });
      }

      const newProduct = await storage.createProduct(productData);
      res.json(newProduct);
    } catch (error) {
      console.error("Failed to create product:", error);
      res.status(500).json({ message: "Failed to create product" });
    }
  });

  app.delete("/api/admin/products/:id", isAdminAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteProduct(id);
      res.json({ success: true, message: "Product deleted successfully" });
    } catch (error) {
      console.error("Failed to delete product:", error);
      res.status(500).json({ message: "Failed to delete product" });
    }
  });
  
  // Get product variants endpoint
  app.get("/api/products/:id/variants", async (req, res) => {
    try {
      const { id } = req.params;
      const variants = await storage.getProductVariants(id);
      res.json(variants);
    } catch (error) {
      console.error("Failed to get product variants:", error);
      res.status(500).json({ message: "Failed to get product variants" });
    }
  });
  
  // Create product variant endpoint (admin only)
  app.post("/api/admin/products/:id/variants", isAdminAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const variantData = req.body;
      
      const variant = await storage.createProductVariant({
        ...variantData,
        productId: id
      });
      
      res.json(variant);
    } catch (error) {
      console.error("Failed to create product variant:", error);
      res.status(500).json({ message: "Failed to create product variant" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
