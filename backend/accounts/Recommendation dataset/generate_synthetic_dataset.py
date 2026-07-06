import csv
import os
import random

# Lists of exact Crops, Soils, and Fertilizers from VeggieLoop database
CROPS = [
    'Apple', 'Banana', 'Barley', 'Beetroot', 'Bitter Gourd', 'Black Gram', 'Blackberry', 'Blueberry', 
    'Bottle Gourd', 'Brinjal', 'Broccoli', 'Cabbage', 'Capsicum', 'Cardamom', 'Carrot', 'Cashew', 
    'Cauliflower', 'Chickpea', 'Chili', 'Cinnamon', 'Coconut', 'Coffee', 'Cotton', 'Cucumber', 
    'Garlic', 'Ginger', 'Grape', 'Green Gram', 'Groundnut', 'Guava', 'Lemon', 'Lentil', 'Maize', 
    'Mango', 'Millet', 'Muskmelon', 'Mustard', 'Okra', 'Onion', 'Orange', 'Papaya', 'Parsnip', 
    'Pea', 'Peach', 'Pear', 'Pigeon Pea', 'Pineapple', 'Plum', 'Pomegranate', 'Potato', 'Pumpkin', 
    'Radish', 'Rice', 'Rubber', 'Rye', 'Sorghum', 'Soybean', 'Spinach', 'Strawberry', 'Sugarcane', 
    'Sunflower', 'Sweet Potato', 'Tea', 'Tomato', 'Turmeric', 'Turnip', 'Vanilla', 'Watermelon', 'Wheat'
]

SOILS = [
    'Acidic Soil', 'Alluvial', 'Black Soil', 'Clay', 'Clay Loam', 'Laterite', 'Loamy', 'Red Soil', 
    'Sandy', 'Sandy Loam'
]

FERTILIZERS = ['NK', 'NPK', 'Organic', 'PK', 'Urea']

# Group crops for consistent rules
NITROGEN_LOVING = {'Rice', 'Wheat', 'Sugarcane', 'Maize', 'Cotton', 'Sorghum', 'Millet', 'Barley', 'Rye'}
LEGUMES = {'Chickpea', 'Black Gram', 'Green Gram', 'Lentil', 'Pigeon Pea', 'Soybean', 'Pea', 'Groundnut'}
FRUITS = {
    'Apple', 'Banana', 'Blueberry', 'Blackberry', 'Grape', 'Mango', 'Orange', 'Papaya', 'Peach', 'Pear', 
    'Pineapple', 'Plum', 'Pomegranate', 'Strawberry', 'Watermelon', 'Guava', 'Lemon', 'Cashew', 'Coconut'
}
VEGETABLES = {
    'Beetroot', 'Bitter Gourd', 'Bottle Gourd', 'Brinjal', 'Broccoli', 'Cabbage', 'Capsicum', 'Carrot', 
    'Cauliflower', 'Chili', 'Cucumber', 'Garlic', 'Ginger', 'Okra', 'Onion', 'Potato', 'Pumpkin', 
    'Radish', 'Spinach', 'Sweet Potato', 'Turmeric', 'Turnip', 'Tomato', 'Parsnip'
}

def determine_fertilizer(crop, soil, area):
    # Rule 1: Sandy or Acidic soils generally need Organic fertilizer to improve soil texture and health
    if soil in ['Sandy', 'Acidic Soil']:
        return 'Organic'
        
    # Rule 2: Nitrogen-loving crops on water-retaining clay/alluvial soils need Urea
    if crop in NITROGEN_LOVING and soil in ['Clay', 'Alluvial', 'Black Soil']:
        return 'Urea'
        
    # Rule 3: Nitrogen-fixing legumes do not need added Nitrogen, so PK is recommended
    if crop in LEGUMES:
        return 'PK'
        
    # Rule 4: Fruits on Loamy/Clay Loam/Red soils need NK (Potassium & Nitrogen)
    if crop in FRUITS and soil in ['Loamy', 'Clay Loam', 'Red Soil', 'Laterite']:
        return 'NK'
        
    # Rule 5: Vegetables are fast-growing and need all elements, so NPK is default
    if crop in VEGETABLES:
        return 'NPK'
        
    # Fallbacks
    if soil in ['Black Soil', 'Clay Loam']:
        return 'NPK'
        
    return 'Organic'

def generate(num_records=1500, noise_rate=0.03):
    base_dir = os.path.dirname(os.path.abspath(__file__))
    csv_path = os.path.join(base_dir, 'fertilizer_recommendation_dataset.csv')
    
    random.seed(42)  # Set seed for reproducible generation
    
    records = []
    for i in range(1, num_records + 1):
        crop = random.choice(CROPS)
        soil = random.choice(SOILS)
        # Random area between 0.5 and 10.0 acres, rounded to 2 decimal places
        area = round(random.uniform(0.5, 10.0), 2)
        
        # Determine clean label
        fertilizer = determine_fertilizer(crop, soil, area)
        
        # Inject small amount of noise to simulate real-world data collection
        if random.random() < noise_rate:
            # Pick a different random fertilizer
            other_ferts = [f for f in FERTILIZERS if f != fertilizer]
            fertilizer = random.choice(other_ferts)
            
        records.append([i, crop, soil, area, fertilizer])
        
    with open(csv_path, mode='w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(['Row_ID', 'Crop_Type', 'Soil_Type', 'Area_Acres', 'Recommended_Fertilizer'])
        writer.writerows(records)
        
    print(f"Successfully generated {num_records} synthetic records with {noise_rate*100}% noise.")
    print(f"Dataset saved to: {csv_path}")

if __name__ == '__main__':
    generate()
