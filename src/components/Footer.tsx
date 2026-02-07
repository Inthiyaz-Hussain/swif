import { Link } from "react-router-dom";
import {
  Package,
  Mail,
  MapPin,
  Phone,
  Heart,
  FileText,
  Shield,
} from "lucide-react";

const Footer = () => {
  return (
    <footer className="bg-gray-900 text-gray-300 border-t border-gray-800 mt-20 relative overflow-hidden">
      <div className="container mx-auto px-4 py-12 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="lg:col-span-2">
            <div className="mb-4 flex flex-col items-start  max-w-sm">
              {/* <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-orange-500 rounded-lg flex items-center justify-center">
                <Package className="w-9 h-5 text-white" />
              </div> */}
              {/* <span className="text-white">Swiftora</span> */}
              <img
                src="/footer-logo.jpg"
                alt="Swiftora Logo"
                className="w-32 object-contain "
              />
            </div>
            <p className="text-sm text-gray-400 mb-4 max-w-md">
              Swiftora is a unified logistics aggregator helping Indian
              businesses ship faster with multi-carrier integrations,
              automation, and real-time insights.
            </p>
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <MapPin className="w-4 h-4" />
              <span>Bangalore, Karnataka, India</span>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-4 text-white">Product</h3>
            <div className="flex flex-col gap-2">
              <Link
                to="/dashboard"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                Dashboard
              </Link>
              <Link
                to="/tracking"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                Tracking & Experience
              </Link>
              <Link
                to="/contact"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                Shipping Network
              </Link>
              <Link
                to="/"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                Automation & Intelligence
              </Link>
              <Link
                to="/"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                COD & Finanace
              </Link>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-4 text-white">Integrations</h3>
            <div className="flex flex-col gap-2">
              <Link
                to="/about"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                Couriers
              </Link>
              <Link
                to="/contact"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                Sales Channels
              </Link>
              <Link
                to="/dashboard/support"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                APIs & Webhooks
              </Link>
              <Link
                to="/dashboard/terms-and-conditions"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                Plugins
              </Link>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-4 text-white">Resources</h3>
            <div className="flex flex-col gap-2">
              <Link
                to="/about"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                Documentation
              </Link>
              <Link
                to="/contact"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                API Reference
              </Link>
              <Link
                to="/dashboard/support"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                FAQs
              </Link>
              <Link
                to="/dashboard/terms-and-conditions"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                Support
              </Link>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-4 text-white">Company</h3>
            <div className="flex flex-col gap-2">
              <Link
                to="/about"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                About Us
              </Link>
              <Link
                to="/contact"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                Contact
              </Link>
              <Link
                to="/dashboard/support"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                Careers
              </Link>
              <Link
                to="/dashboard/terms-and-conditions"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                Blog
              </Link>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-4 text-white">Compliance</h3>
            <div className="flex flex-col gap-2">
              <Link
                to="/about"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                GDPR compliant
              </Link>
              <Link
                to="/contact"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                ISO / SOc
              </Link>
              <Link
                to="/dashboard/support"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                Data secruity note
              </Link>
              <Link
                to="/dashboard/terms-and-conditions"
                className="text-sm text-gray-400 hover:text-white transition-all hover:translate-x-1 inline-block"
              >
                Built for Indian e-commerce
              </Link>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-4 text-white">Information</h3>
            <div className="flex flex-col gap-2 text-sm text-gray-400">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4" />
                <span>Documentation</span>
              </div>
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4" />
                <span>Privacy Policy</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4" />
                <span>+91 1800-XXX-XXXX</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4" />
                <span>support@swiftora.com</span>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-gray-800 mt-8 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-sm text-gray-400">
            © 2025 Swiftora. All rights reserved.
          </p>
          <div>
            <Link to="" className="text-sm text-gray-400">
              Terms of Service{" "}
            </Link>
            |{" "}
            <Link to="" className="text-sm text-gray-400">
              Refund Policy{" "}
            </Link>
          </div>
          {/* <p className="text-sm text-gray-400 flex items-center gap-1">
            Made with <Heart className="w-4 h-4 text-red-500" /> for Indian
            e-commerce
          </p> */}
        </div>
      </div>
    </footer>
  );
};

export default Footer;
