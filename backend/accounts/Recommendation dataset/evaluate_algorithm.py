import csv
import os
import random

def load_data(filepath):
    data = []
    with open(filepath, mode='r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        for row in reader:
            data.append({
                'crop': row['Crop_Type'].strip().lower(),
                'soil': row['Soil_Type'].strip().lower(),
                'area': float(row['Area_Acres']),
                'fertilizer': row['Recommended_Fertilizer'].strip()
            })
    return data

def weighted_distance(sample_a, sample_b):
    # Features weights
    # Crop is the most critical feature, Soil is secondary, Area has the smallest weight
    w_crop = 100.0
    w_soil = 10.0
    w_area = 1.0
    
    crop_dist = 0.0 if sample_a['crop'] == sample_b['crop'] else 1.0
    soil_dist = 0.0 if sample_a['soil'] == sample_b['soil'] else 1.0
    area_dist = abs(sample_a['area'] - sample_b['area'])
    
    return (w_crop * crop_dist) + (w_soil * soil_dist) + (w_area * area_dist)

def predict_1nn(train_set, test_sample):
    if not train_set:
        return "NPK"  # Default fallback
    
    # Find the training sample with the minimum distance
    closest = min(train_set, key=lambda train_sample: weighted_distance(test_sample, train_sample))
    return closest['fertilizer']

def evaluate():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    csv_path = os.path.join(base_dir, 'fertilizer_recommendation_dataset.csv')
    
    if not os.path.exists(csv_path):
        print(f"Error: Dataset not found at {csv_path}. Please run convert_xlsx_to_csv.py first.")
        return
        
    dataset = load_data(csv_path)
    
    # Set seed for reproducible train-test split
    random.seed(42)
    random.shuffle(dataset)
    
    split_idx = int(len(dataset) * 0.8)
    train_set = dataset[:split_idx]
    test_set = dataset[split_idx:]
    
    print("=" * 60)
    print("      FERTILIZER RECOMMENDATION ALGORITHM EVALUATION REPORT")
    print("=" * 60)
    print(f"Dataset Size:  {len(dataset)} records")
    print(f"Train Set Size: {len(train_set)} records")
    print(f"Test Set Size:  {len(test_set)} records")
    print(f"Algorithm:      Weighted 1-Nearest Neighbor (1-NN) Instance Classifier")
    print("-" * 60)
    
    correct = 0
    y_true = []
    y_pred = []
    
    # Class mapping for metrics
    classes = sorted(list(set(d['fertilizer'] for d in dataset)))
    metrics = {cls: {'tp': 0, 'fp': 0, 'fn': 0, 'tn': 0} for cls in classes}
    
    for test_sample in test_set:
        true_fert = test_sample['fertilizer']
        pred_fert = predict_1nn(train_set, test_sample)
        
        y_true.append(true_fert)
        y_pred.append(pred_fert)
        
        if true_fert == pred_fert:
            correct += 1
            metrics[true_fert]['tp'] += 1
        else:
            metrics[true_fert]['fn'] += 1
            metrics[pred_fert]['fp'] += 1
            
    accuracy = correct / len(test_set)
    print(f"Overall Accuracy Score: {accuracy:.4f} ({accuracy * 100:.2f}%)")
    print("-" * 60)
    
    # Print Classification Report
    print(f"{'Fertilizer Class':<18} | {'Precision':<10} | {'Recall':<10} | {'F1-Score':<10}")
    print("-" * 60)
    
    total_f1 = 0
    valid_classes = 0
    for cls in classes:
        tp = metrics[cls]['tp']
        fp = metrics[cls]['fp']
        fn = metrics[cls]['fn']
        
        precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = 2 * (precision * recall) / (precision + recall) if (precision + recall) > 0 else 0.0
        
        print(f"{cls:<18} | {precision:<10.2%} | {recall:<10.2%} | {f1:<10.2%}")
        
        # Only average classes that appear in test set (tp + fn > 0)
        if (tp + fn) > 0:
            total_f1 += f1
            valid_classes += 1
            
    avg_f1 = total_f1 / valid_classes if valid_classes > 0 else 0.0
    print("-" * 60)
    print(f"{'Macro-Average F1':<18} | {'-':<10} | {'-':<10} | {avg_f1:<10.2%}")
    print("=" * 60)
    print("\nConfusion Matrix:")
    print("-" * 60)
    print("True \\ Pred".ljust(12), end="")
    for cls in classes:
        print(f"{cls:>8}", end="")
    print()
    
    for true_cls in classes:
        print(f"{true_cls:<12}", end="")
        for pred_cls in classes:
            # Count times true_cls was predicted as pred_cls
            count = sum(1 for t, p in zip(y_true, y_pred) if t == true_cls and p == pred_cls)
            print(f"{count:>8}", end="")
        print()
    print("=" * 60)

if __name__ == '__main__':
    evaluate()
