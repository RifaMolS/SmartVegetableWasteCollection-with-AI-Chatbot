export const pickupLocation = (task = {}) => {
  if (task.pickup_location) return task.pickup_location;
  if (task.location) return task.location;
  const description = task.description || '';
  const match = description.match(/Pickup location:\s*([^\n\r]+)/i);
  return match ? match[1].trim() : '';
};

export const pickupItemsText = (task = {}) => {
  if (Array.isArray(task.items) && task.items.length) {
    return task.items
      .map((item) => `${item.waste_name || item.name}: ${item.estimated_quantity} kg`)
      .join(', ');
  }
  return `${task.waste_type || 'Waste'}: ${task.estimated_quantity || 0} kg`;
};
