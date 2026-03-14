# SellAuth Weebvault Theme

A sleek, premium, and responsive custom theme designed tailored specifically for **SellAuth** (or similar compatible storefronts). 

## 🚀 Overview

The **Weebvault** theme is a highly customizable, component-driven e-commerce interface using modern web technologies. It is built to offer a "clean & premium" aesthetic, utilizing glowing accents, smooth hover effects, dynamic background sizing, and built-in mobile optimization to completely eliminate awkward horizontal overflows out-of-the-box.

**Key Features:**
- Out-of-the-box **mobile-first responsive design**.
- Engineered with a dynamic CSS variable injection system, allowing effortless color, layout, and font configuration via the store's dashboard.
- Native component and snippet architectures for clean templating (Hero, Products, MyVouches, Announcements, Navbar, Footer, Meta-tags).
- Built-in bot protection options using Altcha or Google reCAPTCHA.
- Full `schema.json` integration for dynamic theme previews and settings customizations straight from the SellAuth dashboard.

---

## 🛠️ Built With / Technologies Used

This theme leverages a robust stack of modern libraries and utilities, heavily utilizing a CDN approach alongside optimized custom assets:

**Core Templating & Logic**
- **Nunjucks (`.njk`)**: HTML templating engine used for dynamic layout rendering, snippet injection (`{% render_snippet %}`), and component compilation (`{% render_component %}`).
- **Alpine.js**: Lightweight JavaScript framework for reactive and interactive UI states (`x-data="app"`).

**Styling & UI Components**
- **Bootstrap 5.3.2**: CSS/JS framework for grid layout and fundamental UI scaffolding (Running natively in `data-bs-theme="dark"`).
- **Custom CSS**: Including `pro.css` and `custom.css` with fine-tuned global resets, premium banner designs, and root UI variables.
- **FontAwesome 6.5.2**: Comprehensive vector icon library.
- **Google Fonts**: Dynamically injected based on `schema.json` configuration (defaulting to **Poppins**).

**Utilities**
- **jQuery 3.7.1**: Industry-standard DOM manipulation tool.
- **Choices.js**: For beautiful, customizable select boxes and text inputs.
- **JS Cookie**: Simplified client-side cookie management.

---

## 📂 Project Structure

- **`/assets`**: Contains static assets like `custom.css`, `pro.css`, `script.js`, and images.
- **`/components`**: Reusable structural blocks exposed via schema (e.g., `hero`, `products`, `myvouches`, `navbar`, `footer`).
- **`/layouts`**: The main page wrappers, primarily `master.njk` which loads global assets and wraps `{{ templateContent | safe }}`.
- **`/snippets`**: Smaller executable template pieces like `meta-tags.njk`, `customer-login-modal.njk`, and third-party integration scripts.
- **`/templates`**: The respective views for the different pages across the shop (`cart`, `product`, `feedback`, `status`, `blog`).
- **`schema.json`**: The core SellAuth block configuration scheme that tells the dashboard what settings/components are available to be utilized on the store builder.
- **`settings.json`** & **`settings.default.json`**: Theme configurations containing default variables (e.g., initial fonts, background configs, and color hexes).

---

## 💻 How to Run & Install

Because this is a server-side compiled template designed specifically for SellAuth, it requires the SellAuth backend to parse the `.njk` files and inject shop variables (e.g., `shop.id`, `shop_customer`, `global.properties`). 

### 1. Production Installation (Direct Upload)
1. Select all the files spanning the root folder (`assets`, `components`, `layouts`, `snippets`, `templates`, `schema.json`, `settings.json`, etc.).
2. Package them into a `.zip` archive.
3. Log in to your SellAuth Dashboard.
4. Navigate to your storefront's **Design / Themes** settings page.
5. Upload the `.zip` archive via the Custom Theme uploader.
6. Set "Weebvault" as your active/published theme.

### 2. Local Development & Preview
Because Nunjucks variables like `{{ shop.name }}` rely on the backend platform:
- You cannot simply open the `.njk` files locally in your web browser. Doing so will result in raw `{% ... %}` tags being displayed instead of the rendered UI.
- To test your code changes, it is recommended to manage it via ongoing version iterations on a sandbox storefront on SellAuth, or by explicitly spoofing local JSON contexts into Nunjucks if you choose to set up a mock Node.js environment.

## 🎨 Theme Customization

Once uploaded to your storefront, you can dynamically change the store's look and feel from your platform's Customization Toolbar. Modifiable parameters driven by the `schema.json` include:

- `theme_color` dynamic
- `primary_background_color` & `secondary_background_color`
- `primary_border_color`
- Snow Effect Toggle & Snowflake Colors
- Branding (Fonts, Hero Backgrounds, and Section alignments)
