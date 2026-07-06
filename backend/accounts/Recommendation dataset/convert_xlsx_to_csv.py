import openpyxl
import csv
import os

def convert():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    xlsx_path = os.path.join(base_dir, 'crop_soil_area_fertilizer_distribution.xlsx')
    csv_path = os.path.join(base_dir, 'fertilizer_recommendation_dataset.csv')
    
    if not os.path.exists(xlsx_path):
        print(f"Error: Excel file not found at {xlsx_path}")
        return

    wb = openpyxl.load_workbook(xlsx_path, data_only=True)
    sheet = wb.active
    
    rows_written = 0
    with open(csv_path, mode='w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        # Write header
        writer.writerow(['Row_ID', 'Crop_Type', 'Soil_Type', 'Area_Acres', 'Recommended_Fertilizer'])
        
        for r in range(2, sheet.max_row + 1):
            crop = sheet.cell(row=r, column=2).value
            soil = sheet.cell(row=r, column=3).value
            area = sheet.cell(row=r, column=4).value
            fert = sheet.cell(row=r, column=5).value
            
            # Clean values
            if crop is not None and soil is not None and area is not None and fert is not None:
                crop_str = str(crop).strip()
                soil_str = str(soil).strip()
                fert_str = str(fert).strip()
                
                # Exclude footer rows
                if 'total' in crop_str.lower() or 'total' in soil_str.lower():
                    continue
                
                try:
                    area_val = float(area)
                    rows_written += 1
                    writer.writerow([rows_written, crop_str, soil_str, area_val, fert_str])
                except ValueError:
                    continue
                    
    print(f"Successfully converted Excel to CSV: {csv_path}")
    print(f"Total valid dataset rows written: {rows_written}")

if __name__ == '__main__':
    convert()
