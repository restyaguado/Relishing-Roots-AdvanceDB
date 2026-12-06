(() => {
  const DEFAULT_IMAGE = 'images/default-recipe.png';
  const MAX_IMAGE_SIZE = 900;

  const form = document.getElementById('recipe-form');
  const photoInput = document.getElementById('photo');
  const photoName = document.getElementById('photo-name');
  const preview = document.getElementById('photo-preview');
  const errorMessage = document.getElementById('form-error');

  let pendingImage = Promise.resolve(null);

  function toLines(text) {
    return text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  }

  function readImage(file) {
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const image = new Image();

      image.onload = () => {
        const scale = Math.min(1, MAX_IMAGE_SIZE / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(objectUrl);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };

      image.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('unreadable image'));
      };

      image.src = objectUrl;
    });
  }

  function showError(message) {
    errorMessage.textContent = message;
    errorMessage.hidden = !message;
  }

  photoInput.addEventListener('change', () => {
    const file = photoInput.files[0];
    showError('');

    if (!file) {
      photoName.textContent = '';
      preview.hidden = true;
      pendingImage = Promise.resolve(null);
      return;
    }

    photoName.textContent = file.name;
    pendingImage = readImage(file)
      .then((dataUrl) => {
        preview.src = dataUrl;
        preview.hidden = false;
        return dataUrl;
      })
      .catch(() => {
        preview.hidden = true;
        showError('That file could not be read as an image.');
        return null;
      });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const title = data.get('title').trim();
    if (!title) return;

    const image = await pendingImage;
    const saved = addRecipe({
      image: image || DEFAULT_IMAGE,
      category: data.get('category'),
      title,
      description: data.get('description').trim(),
      story: data.get('story').trim(),
      ingredients: toLines(data.get('ingredients')),
      steps: toLines(data.get('steps')),
    });

    if (!saved) {
      showError('The recipe could not be saved. Browser storage is full, try a smaller photo.');
      return;
    }

    location.href = 'index.html';
  });
})();
