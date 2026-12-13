import React, { useState } from 'react'
import { TextField, Button, Box, Alert, Stack } from '@mui/material'
import { useFormik } from 'formik'
import * as yup from 'yup'
import { useHistory, useLocation } from 'react-router-dom'
import { apiUrl } from '../utils/api'
import AuthShell, { AuthLink } from './AuthShell'

const validationSchema = yup.object({
    password: yup
        .string()
        .min(5, 'Password is too short')
        .max(72, 'Password is too long')
        .required('Password is required'),
    confirm_password: yup
        .string()
        .oneOf([yup.ref('password'), null], 'Passwords must match')
        .required('Please confirm your password'),
})

function ResetPassword() {
    const history = useHistory()
    const location = useLocation()
    const [success, setSuccess] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const token = new URLSearchParams(location.search).get('token')

    const formik = useFormik({
        initialValues: { password: '', confirm_password: '' },
        validationSchema,
        onSubmit: (values) => {
            setSubmitting(true)
            fetch(apiUrl('/api/v1/reset-password'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    token,
                    password: values.password,
                    confirm_password: values.confirm_password,
                }),
            })
                .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
                .then(({ ok, data }) => {
                    if (ok) {
                        setSuccess(true)
                        setTimeout(() => history.push('/login'), 2000)
                    } else {
                        formik.setFieldError('password', data.error || 'Reset failed')
                    }
                })
                .catch(() => formik.setFieldError('password', 'Something went wrong. Please try again.'))
                .finally(() => setSubmitting(false))
        },
    })

    if (!token) {
        return (
            <AuthShell
                title="Reset link missing"
                subtitle="Use the link from your email, or request a new one."
                footer={<AuthLink to="/forgot-password">Request new link</AuthLink>}
            >
                <Alert severity="error">
                    Missing reset token. Please use the link from your email.
                </Alert>
            </AuthShell>
        )
    }

    return (
        <AuthShell
            title="Set new password"
            subtitle="Choose a new password for your account."
            footer={<AuthLink to="/login">Back to sign in</AuthLink>}
        >
            {success ? (
                <Alert severity="success">
                    Password reset successfully. Redirecting to login…
                </Alert>
            ) : (
                <Box component="form" onSubmit={formik.handleSubmit}>
                    <Stack spacing={2}>
                        <TextField
                            fullWidth
                            id="password"
                            name="password"
                            label="New password"
                            type="password"
                            autoComplete="new-password"
                            value={formik.values.password}
                            onChange={formik.handleChange}
                            onBlur={formik.handleBlur}
                            error={formik.touched.password && !!formik.errors.password}
                            helperText={formik.touched.password && formik.errors.password}
                            required
                        />
                        <TextField
                            fullWidth
                            id="confirm_password"
                            name="confirm_password"
                            label="Confirm new password"
                            type="password"
                            autoComplete="new-password"
                            value={formik.values.confirm_password}
                            onChange={formik.handleChange}
                            onBlur={formik.handleBlur}
                            error={formik.touched.confirm_password && !!formik.errors.confirm_password}
                            helperText={formik.touched.confirm_password && formik.errors.confirm_password}
                            required
                        />
                        <Button
                            fullWidth
                            size="large"
                            type="submit"
                            variant="contained"
                            color="primary"
                            disabled={submitting}
                        >
                            {submitting ? 'Saving…' : 'Reset password'}
                        </Button>
                    </Stack>
                </Box>
            )}
        </AuthShell>
    )
}

export default ResetPassword
