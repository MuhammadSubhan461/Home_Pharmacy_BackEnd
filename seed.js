const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');
const Product = require('./models/Product');

// Load environment variables
dotenv.config();

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/home-pharmacy', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

const sampleProducts = [
  {
    name: "Panadol Extra",
    genericName: "Paracetamol",
    description: "Effective pain relief and fever reducer. Contains 500mg paracetamol per tablet.",
    category: "pain-relief",
    price: 150,
    stock: 100,
    unit: "tablets",
    dosage: "500mg",
    manufacturer: "GSK",
    requiresPrescription: false,
    tags: ["pain", "fever", "headache", "paracetamol"],
    isActive: true,
    isFeatured: true
  },
  {
    name: "Augmentin 625mg",
    genericName: "Amoxicillin + Clavulanate",
    description: "Broad-spectrum antibiotic for bacterial infections.",
    category: "antibiotics",
    price: 450,
    stock: 50,
    unit: "tablets",
    dosage: "625mg",
    manufacturer: "GSK",
    requiresPrescription: true,
    tags: ["antibiotic", "infection", "bacterial"],
    isActive: true,
    isFeatured: false
  },
  {
    name: "Insulin Aspart",
    genericName: "Insulin Aspart",
    description: "Fast-acting insulin for diabetes management.",
    category: "diabetes",
    price: 1200,
    stock: 25,
    unit: "units",
    dosage: "100IU/ml",
    manufacturer: "Novo Nordisk",
    requiresPrescription: true,
    tags: ["diabetes", "insulin", "blood sugar"],
    isActive: true,
    isFeatured: true
  },
  {
    name: "Ventolin Inhaler",
    genericName: "Salbutamol",
    description: "Bronchodilator for asthma and respiratory conditions.",
    category: "respiratory",
    price: 350,
    stock: 30,
    unit: "pieces",
    dosage: "100mcg/dose",
    manufacturer: "GSK",
    requiresPrescription: true,
    tags: ["asthma", "respiratory", "inhaler"],
    isActive: true,
    isFeatured: false
  },
  {
    name: "Vitamin D3 1000IU",
    genericName: "Cholecalciferol",
    description: "Essential vitamin supplement for bone health and immunity.",
    category: "vitamins",
    price: 280,
    stock: 75,
    unit: "capsules",
    dosage: "1000IU",
    manufacturer: "Various",
    requiresPrescription: false,
    tags: ["vitamin", "bone health", "immunity"],
    isActive: true,
    isFeatured: true
  },
  {
    name: "First Aid Kit",
    genericName: "Medical Supplies",
    description: "Complete first aid kit with bandages, antiseptics, and emergency supplies.",
    category: "first-aid",
    price: 850,
    stock: 15,
    unit: "pieces",
    manufacturer: "Various",
    requiresPrescription: false,
    tags: ["first aid", "emergency", "bandages"],
    isActive: true,
    isFeatured: false
  },
  {
    name: "Omeprazole 20mg",
    genericName: "Omeprazole",
    description: "Proton pump inhibitor for acid reflux and stomach ulcers.",
    category: "gastrointestinal",
    price: 200,
    stock: 60,
    unit: "capsules",
    dosage: "20mg",
    manufacturer: "Various",
    requiresPrescription: true,
    tags: ["stomach", "acid reflux", "ppi"],
    isActive: true,
    isFeatured: false
  },
  {
    name: "Ibuprofen 400mg",
    genericName: "Ibuprofen",
    description: "Non-steroidal anti-inflammatory drug for pain and inflammation.",
    category: "pain-relief",
    price: 120,
    stock: 80,
    unit: "tablets",
    dosage: "400mg",
    manufacturer: "Various",
    requiresPrescription: false,
    tags: ["pain", "inflammation", "nsaid"],
    isActive: true,
    isFeatured: false
  }
];

const importData = async () => {
  try {
    // Clear existing data
    await Product.deleteMany();
    console.log('🧹 Cleared existing products');

    // Import sample products
    await Product.insertMany(sampleProducts);
    console.log('✅ Sample products imported successfully');

    console.log('🎉 Database seeded successfully!');
    process.exit();
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    process.exit(1);
  }
};

const destroyData = async () => {
  try {
    await Product.deleteMany();
    await User.deleteMany({ role: 'user' }); // Don't delete admins
    console.log('🧹 Data destroyed successfully');
    process.exit();
  } catch (error) {
    console.error('❌ Error destroying data:', error);
    process.exit(1);
  }
};

// Run based on command line arguments
if (process.argv[2] === '-d') {
  destroyData();
} else {
  importData();
}
