"""
VeggieLoop - Fertilizer Recommendation Machine Learning Pipeline
This script trains a Random Forest Classifier to recommend fertilizers
based on Crop Type, Soil Type, and Cultivation Area.
"""

import os
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, accuracy_score, confusion_matrix

def train_and_evaluate():
    # 1. Load the generated dataset
    base_dir = os.path.dirname(os.path.abspath(__file__))
    csv_path = os.path.join(base_dir, 'fertilizer_recommendation_dataset.csv')
    
    if not os.path.exists(csv_path):
        print(f"Error: Dataset not found at {csv_path}. Please run generate_synthetic_dataset.py first.")
        return
        
    df = pd.read_csv(csv_path)
    print(f"Loaded dataset containing {df.shape[0]} rows and {df.shape[1]} columns.\n")
    
    # 2. Preprocess Categorical Variables
    # We use Label Encoding to convert text labels (Crops, Soils, Fertilizers) to integers
    le_crop = LabelEncoder()
    le_soil = LabelEncoder()
    le_fert = LabelEncoder()
    
    df['Crop_Encoded'] = le_crop.fit_transform(df['Crop_Type'])
    df['Soil_Encoded'] = le_soil.fit_transform(df['Soil_Type'])
    df['Fertilizer_Encoded'] = le_fert.fit_transform(df['Recommended_Fertilizer'])
    
    # Define features (X) and target (y)
    X = df[['Crop_Encoded', 'Soil_Encoded', 'Area_Acres']]
    y = df['Fertilizer_Encoded']
    
    # 3. Train/Test Split (80% Train, 20% Test)
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
    
    # 4. Initialize and Train the Random Forest Classifier
    # We use 100 decision trees to form a robust ensemble model
    clf = RandomForestClassifier(n_estimators=100, random_state=42)
    clf.fit(X_train, y_train)
    
    # 5. Predict on test data
    y_pred = clf.predict(X_test)
    
    # 6. Calculate Metrics
    accuracy = accuracy_score(y_test, y_pred)
    target_names = [str(cls) for cls in le_fert.classes_]
    
    print("=" * 60)
    print("         MACHINE LEARNING MODEL EVALUATION REPORT")
    print("=" * 60)
    print(f"Model Algorithm:  Random Forest Classifier (Ensemble of Decision Trees)")
    print(f"Training Samples: {X_train.shape[0]}")
    print(f"Testing Samples:  {X_test.shape[0]}")
    print(f"Accuracy Score:   {accuracy:.4f} ({accuracy * 100:.2f}%)")
    print("-" * 60)
    
    # Classification Report (Precision, Recall, F1-Score)
    print("Classification Report:")
    print(classification_report(y_test, y_pred, target_names=target_names))
    
    # Confusion Matrix
    print("Confusion Matrix:")
    cm = confusion_matrix(y_test, y_pred)
    cm_df = pd.DataFrame(cm, index=le_fert.classes_, columns=le_fert.classes_)
    print(cm_df)
    print("=" * 60)
    
    # Show Feature Importance
    importances = clf.feature_importances_
    features = ['Crop_Type', 'Soil_Type', 'Area_Acres']
    print("\nFeature Importances:")
    for feat, imp in zip(features, importances):
        print(f" - {feat}: {imp:.4%}")
    print("=" * 60)

if __name__ == '__main__':
    train_and_evaluate()
